"""Legacy editor rows used only when a saved brief has no explicit questions."""

DEFAULT_QUESTIONS = [
    {"id": identifier, "section": section, "label": label, "hint": hint}
    for identifier, section, label, hint in (
        ("overview", "Project", "Project overview", "Describe the project, product, or service."),
        (
            "goal",
            "Project",
            "Project goal",
            "Describe the main goal and how success will be measured.",
        ),
        (
            "audience",
            "Audience",
            "Audience",
            "Describe the people using the final work and what they need.",
        ),
        (
            "deliverables",
            "Scope",
            "Deliverables",
            "List the pages, features, assets, or other deliverables.",
        ),
        (
            "constraints",
            "Scope",
            "Scope & requirements",
            "Include exclusions, technical requirements, and dependencies.",
        ),
        (
            "references",
            "Direction",
            "References & direction",
            "Add links, visual direction, brand guidelines, or examples.",
        ),
        (
            "timeline",
            "Planning",
            "Timeline",
            "Add the target date, milestones, and any fixed deadlines.",
        ),
        (
            "budget",
            "Planning",
            "Budget & approvals",
            "Include the budget range, decision maker, and review process.",
        ),
    )
]
