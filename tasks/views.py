import json
from datetime import date

from django.contrib import messages
from django.db.models import Q
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.http import require_http_methods, require_POST

from .forms import TaskEditForm
from .models import Task


def task_list(request):
    if request.method == "POST":
        title = request.POST.get("title", "").strip()
        description = request.POST.get("description", "").strip()
        due_date_value = request.POST.get("due_date", "").strip()

        if not title:
            messages.error(request, "Add a task title before saving.")
        else:
            try:
                due_date = date.fromisoformat(due_date_value) if due_date_value else None
            except ValueError:
                messages.error(request, "Choose a valid due date.")
            else:
                Task.objects.create(
                    title=title,
                    description=description,
                    due_date=due_date,
                )
                messages.success(request, "Task added.")
                return redirect("task_list")

    query = request.GET.get("q", "").strip()
    tasks = Task.objects.order_by("completed", "due_date", "-created_at")
    if query:
        tasks = tasks.filter(
            Q(title__icontains=query) | Q(description__icontains=query)
        )

    return render(request, "tasks/task_list.html", {
        "tasks": tasks,
        "total_tasks": tasks.count(),
        "completed_tasks": tasks.filter(completed=True).count(),
        "today": date.today(),
        "query": query,
    })


@require_http_methods(["GET", "POST"])
def task_edit(request, pk):
    task = get_object_or_404(Task, pk=pk)
    form = TaskEditForm(request.POST or None, instance=task)

    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Task updated.")
        return redirect("task_list")

    return render(request, "tasks/task_edit.html", {
        "form": form,
        "task": task,
    })


@require_POST
def task_action(request, pk):
    task = get_object_or_404(Task, pk=pk)
    action = request.POST.get("action")

    if action == "toggle":
        task.completed = not task.completed
        task.completed_at = timezone.now() if task.completed else None
        task.save(update_fields=["completed", "completed_at"])
        messages.success(
            request,
            "Task marked as complete." if task.completed else "Task marked as active.",
        )
    elif action == "delete":
        task.delete()
        messages.success(request, "Task deleted.")
    else:
        messages.error(request, "That task action is not supported.")

    return redirect("task_list")


@require_http_methods(["PUT", "DELETE"])
def task_detail(request, pk):
    task = get_object_or_404(Task, pk=pk)

    if request.method == "DELETE":
        task.delete()
        return HttpResponse(status=204)

    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Request body must be valid JSON."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "JSON body must be an object."}, status=400)

    if "title" in data:
        if not isinstance(data["title"], str) or not data["title"].strip():
            return JsonResponse({"error": "title must be a non-empty string."}, status=400)
        task.title = data["title"].strip()

    if "description" in data:
        if not isinstance(data["description"], str):
            return JsonResponse({"error": "description must be a string."}, status=400)
        task.description = data["description"]

    if "completed" in data:
        if not isinstance(data["completed"], bool):
            return JsonResponse({"error": "completed must be true or false."}, status=400)
        if data["completed"] != task.completed:
            task.completed_at = timezone.now() if data["completed"] else None
        task.completed = data["completed"]

    if "due_date" in data:
        try:
            task.due_date = date.fromisoformat(data["due_date"]) if data["due_date"] else None
        except (TypeError, ValueError):
            return JsonResponse(
                {"error": "due_date must be YYYY-MM-DD or null."},
                status=400,
            )

    task.save()
    return JsonResponse({
        "id": task.pk,
        "title": task.title,
        "description": task.description,
        "completed": task.completed,
        "completed_at": task.completed_at.isoformat() if task.completed_at else None,
        "due_date": task.due_date.isoformat() if task.due_date else None,
    })