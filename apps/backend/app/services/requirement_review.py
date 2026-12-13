"""Ground generated scope in saved request text and actual client answers."""

import re

from app.schemas.planning import ApplicationPlan

VAGUE = re.compile(r"\b(modern|simple|quickly|ASAP|user[- ]friendly|easy|soon)\b", re.I)
DECISIONS = (
    ("pages", "Pages and scope", "Which pages or screens are required?", 1),
    ("feature", "Required features", "Which features must the first version include?", 1),
    ("deadline", "Delivery date", "What is the exact deadline and are there milestones?", 1),
    ("content", "Content ownership", "Who supplies the copy, images and other content, and when?", 2),
    ("responsibility", "Responsibilities", "Who provides access, reviews the work and approves delivery?", 2),
    ("acceptance", "Definition of done", "What must be demonstrated for the work to be accepted?", 1),
)


def ground_review(result: dict, payload: dict) -> dict:
    plan = result["plan"]
    context = payload.get("context", {})
    original = context.get("originalRequest", context.get("request", ""))
    answers = [
        item.get("text", "") for item in payload.get("history", [])
        if item.get("role") == "user" and item.get("text", "") != original
    ]
    if payload.get("instruction"):
        answers.append(payload["instruction"])
    saved = {q["id"]: q for q in context.get("questions", [])}
    requirements = plan.get("requirements", [])
    # Read-only and focused edits preserve a previously reviewed document.
    previous = payload.get("plan") or {}
    if payload.get("operation") == "revise" and requirements == previous.get("requirements", []):
        return result
    for item in requirements:
        quote = item["quote"]
        sources = [original] if item["source"] == "request" else answers
        row = saved.get(f"plan-requirement-{item['id']}", {})
        user_confirmed = row.get("confirmedByUser") and row.get("status") == "confirmed"
        same_content = row.get("label") == item["label"] and context.get("answers", {}).get(row.get("id")) == item["detail"]
        manual_content = f"requirements:{item['id']}" in payload.get("manualEdits", []) and same_content
        valid = bool(quote.strip()) and any(quote in source for source in sources)
        if item["status"] == "confirmed" and VAGUE.fullmatch(quote.strip()) and not (user_confirmed and same_content):
            item["status"] = "unclear"
            item["question"] = item["question"] or f"What does ‘{quote}’ mean here? Please give a measurable target or example."
        if item["status"] == "missing":
            item["quote"] = ""
        elif not valid and not (user_confirmed and same_content):
            item["status"] = "unclear"
            item["quote"] = ""
            item["question"] = item["question"] or f"Please confirm: {item['label']}?"
        if item["status"] != "confirmed" and not manual_content:
            item["detail"] = "To be confirmed"
    used = {item["id"] for item in requirements}

    def add(identifier, **fields):
        while identifier in used:
            identifier += "_"
        used.add(identifier)
        requirements.append({"id": identifier, "source": "request", **fields})

    for kind, label, question, priority in DECISIONS:
        if not any(item["kind"] == kind for item in requirements):
            add(f"missing-{kind}", label=label, kind=kind, detail="To be confirmed",
                status="missing", quote="", question=question, priority=priority)
    for match in VAGUE.finditer(original):
        term = match.group()
        if not any(item["status"] == "unclear" and term.lower() in item["quote"].lower() for item in requirements):
            add(f"vague-{match.start()}", label=f"Meaning of ‘{term}’", kind="other",
                detail="To be confirmed", status="unclear", quote=term,
                question=f"What does ‘{term}’ mean here? Please give a measurable target or example.",
                priority=1 if term.lower() in {"asap", "quickly", "soon"} else 3)
    if len(requirements) > 60:
        # Keep mandatory decision and vague-term checks, then the highest priority scope.
        requirements = sorted(requirements, key=lambda item: item["priority"])[:60]
    plan["requirements"] = requirements
    # Scope is rendered from evidence-backed requirements, never a parallel invented plan.
    plan["pages"] = []
    plan["features"] = []
    plan["assumptions"] = []
    confirmed = [item["detail"] for item in requirements if item["status"] == "confirmed"]
    plan["summary"] = "\n".join(confirmed)[:4000] or "To be confirmed"
    unresolved = sorted(
        (item for item in requirements if item["status"] != "confirmed" and item["question"]),
        key=lambda item: item["priority"],
    )[:6]
    plan["questions"] = [
        {"id": item["id"], "question": item["question"], "answer": "", "priority": item["priority"]}
        for item in unresolved
    ]
    plan["stage"] = "draft"
    result["plan"] = ApplicationPlan.model_validate(plan).model_dump()
    return result
