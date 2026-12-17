from django.shortcuts import render


def snake_and_ladder(request):
    return render(request, "game/snake_ladder.html")
