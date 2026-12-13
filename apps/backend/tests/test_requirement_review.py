from copy import deepcopy

from app.services.requirement_review import ground_review


def requirement(identifier, **values):
    return {"id": identifier, "label": identifier, "detail": "A proposed requirement",
            "kind": "deliverable", "status": "confirmed", "quote": "contact form",
            "source": "request", "question": "", "priority": 1, **values}


def result(*requirements):
    return {"plan": {"name": "Website", "summary": "Invented summary",
                     "requirements": list(requirements), "pages": [
                         {"id": "checkout", "name": "Checkout", "purpose": "Take payments", "selected": True}
                     ], "features": [], "questions": [], "assumptions": ["Tomorrow"],
                     "stage": "clarifying"}, "reply": "Review the draft", "edits": []}


def test_quotes_are_verified_and_unsupported_scope_is_removed():
    reviewed = ground_review(result(
        requirement("contact", detail="Provide a contact form"),
        requirement("checkout", quote="Take card payments"),
        requirement("style", kind="other", quote="modern"),
    ), {"operation": "analyze", "context": {"originalRequest": "Build a modern website quickly with a contact form."}})["plan"]
    rows = {row["id"]: row for row in reviewed["requirements"]}
    assert rows["contact"]["status"] == "confirmed"
    assert rows["checkout"]["status"] == "unclear"
    assert rows["checkout"]["quote"] == ""
    assert rows["checkout"]["detail"] == "To be confirmed"
    assert rows["style"]["status"] == "unclear"
    assert reviewed["pages"] == reviewed["features"] == reviewed["assumptions"] == []
    assert reviewed["summary"] == "Provide a contact form"
    assert {row["quote"] for row in rows.values() if row["status"] == "unclear"} >= {"modern", "quickly"}
    assert {row["kind"] for row in rows.values() if row["status"] == "missing"} >= {"pages", "deadline", "responsibility", "content", "acceptance"}
    assert all(row["quote"] == "" and row["detail"] == "To be confirmed" for row in rows.values() if row["status"] == "missing")
    assert [q["priority"] for q in reviewed["questions"]] == sorted(q["priority"] for q in reviewed["questions"])


def test_client_answers_cannot_quote_assistant_messages_as_evidence():
    payload = {"operation": "revise", "context": {"originalRequest": "Build a website"}, "history": [
        {"role": "assistant", "text": "Use card payments"},
        {"role": "user", "text": "Deliver by 12 January"},
    ]}
    plan = ground_review(result(
        requirement("deadline", kind="deadline", source="client_answer", quote="12 January", detail="12 January"),
        requirement("cards", source="client_answer", quote="card payments"),
    ), payload)["plan"]
    assert plan["requirements"][0]["status"] == "confirmed"
    assert plan["requirements"][1]["status"] == "unclear"


def test_user_confirmation_survives_revision_only_for_the_same_content():
    row = requirement("manual", quote="", detail="Three pages")
    payload = {"operation": "revise", "context": {"originalRequest": "Build a website", "questions": [
        {"id": "plan-requirement-manual", "label": "manual", "status": "confirmed", "confirmedByUser": True}
    ], "answers": {"plan-requirement-manual": "Three pages"}}}
    assert ground_review(result(row), payload)["plan"]["requirements"][0]["status"] == "confirmed"
    changed = deepcopy(row)
    changed["detail"] = "Ten pages"
    assert ground_review(result(changed), payload)["plan"]["requirements"][0]["status"] == "unclear"


def test_original_request_is_the_quote_source_after_background_changes():
    payload = {"operation": "analyze", "context": {"originalRequest": "Build a website", "request": "Add payments"}}
    plan = ground_review(result(requirement("payments", quote="payments")), payload)["plan"]
    assert plan["requirements"][0]["status"] == "unclear"


def test_manual_unconfirmed_notes_are_preserved_without_entering_confirmed_scope():
    item = requirement("notes", status="unclear", quote="modern", detail="Considering a dark theme")
    payload = {"operation": "revise", "manualEdits": ["requirements:notes"], "context": {
        "originalRequest": "Build a modern website", "questions": [{"id": "plan-requirement-notes", "label": "notes"}],
        "answers": {"plan-requirement-notes": "Considering a dark theme"},
    }}
    plan = ground_review(result(item), payload)["plan"]
    assert plan["requirements"][0]["detail"] == "Considering a dark theme"
    assert plan["requirements"][0]["status"] == "unclear"
    assert plan["summary"] == "To be confirmed"
