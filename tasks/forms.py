from django import forms

from .models import Task


class TaskEditForm(forms.ModelForm):
    class Meta:
        model = Task
        fields = ("title", "description", "due_date")
        widgets = {
            "title": forms.TextInput(attrs={"class": "edit-input", "maxlength": "200"}),
            "description": forms.Textarea(
                attrs={"class": "edit-input edit-textarea", "rows": 4}
            ),
            "due_date": forms.DateInput(attrs={"class": "edit-input", "type": "date"}),
        }
