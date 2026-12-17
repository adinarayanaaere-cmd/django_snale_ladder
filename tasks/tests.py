from django.test import TestCase

from .models import Task


class TaskListViewTests(TestCase):
    def test_task_list_renders_empty_state(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Your list is a blank canvas")

    def test_post_creates_task_and_redirects(self):
        response = self.client.post("/", {
            "title": "Plan the week",
            "description": "Review priorities",
            "due_date": "2026-12-20",
        })

        self.assertRedirects(response, "/")
        task = Task.objects.get()
        self.assertEqual(task.title, "Plan the week")
        self.assertEqual(task.description, "Review priorities")
        self.assertEqual(task.due_date.isoformat(), "2026-12-20")

    def test_task_actions_toggle_and_delete(self):
        task = Task.objects.create(title="Finish report")

        response = self.client.post(f"/tasks/{task.pk}/action/", {"action": "toggle"})
        self.assertRedirects(response, "/")
        task.refresh_from_db()
        self.assertTrue(task.completed)
        self.assertIsNotNone(task.completed_at)
        response = self.client.get("/")
        self.assertRegex(response.content.decode(), r'role="checkbox"\s+aria-checked="true"')
        self.assertContains(response, "Completed at ")

        response = self.client.post(f"/tasks/{task.pk}/action/", {"action": "toggle"})
        self.assertRedirects(response, "/")
        task.refresh_from_db()
        self.assertFalse(task.completed)
        self.assertIsNone(task.completed_at)

        response = self.client.post(f"/tasks/{task.pk}/action/", {"action": "delete"})
        self.assertRedirects(response, "/")
        self.assertFalse(Task.objects.filter(pk=task.pk).exists())

    def test_edit_page_updates_task_fields(self):
        task = Task.objects.create(title="Draft notes", description="Old note")

        response = self.client.get(f"/tasks/{task.pk}/edit/")
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Update task")

        response = self.client.post(f"/tasks/{task.pk}/edit/", {
            "title": "Review notes",
            "description": "Updated note",
            "due_date": "2026-12-27",
        })

        self.assertRedirects(response, "/")
        task.refresh_from_db()
        self.assertEqual(task.title, "Review notes")
        self.assertEqual(task.description, "Updated note")
        self.assertEqual(task.due_date.isoformat(), "2026-12-27")

    def test_blank_title_does_not_create_task(self):
        response = self.client.post("/", {"title": "   "})

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Add a task title before saving.")
        self.assertEqual(Task.objects.count(), 0)

    def test_search_matches_task_titles_and_descriptions(self):
        Task.objects.create(title="Buy groceries", description="Oat milk and coffee")
        Task.objects.create(title="Read a book", description="A quiet evening")

        response = self.client.get("/", {"q": "milk"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context["total_tasks"], 1)
        self.assertContains(response, "Buy groceries")
        self.assertNotContains(response, "Read a book")
