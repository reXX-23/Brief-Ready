"""Opt-in live check: a synthetic PDF's extracted text reaches the planning provider."""

import asyncio
import io

from fastapi import HTTPException
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.core.config import get_settings
from app.services.attachment_reader import document_text
from app.services.groq_planning import generate


async def main():
    writer = PdfWriter()
    page = writer.add_blank_page(width=600, height=800)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): writer._add_object(font)})}
    )
    stream = DecodedStreamObject()
    stream.set_data(
        b"BT /F1 12 Tf 20 700 Td "
        b"(Project code: ORCHID-742. The delivery deadline is 17 August.) Tj ET"
    )
    page[NameObject("/Contents")] = writer._add_object(stream)
    file = io.BytesIO()
    writer.write(file)
    text = document_text(file.getvalue(), "application/pdf")
    assert "ORCHID-742" in text
    plan = {
        "name": "Attachment verification",
        "summary": "",
        "pages": [],
        "features": [],
        "questions": [],
        "assumptions": [],
        "stage": "draft",
    }
    try:
        result = await generate(
            get_settings(),
            {
                "operation": "revise",
                "plan": plan,
                "instruction": "Read the attached PDF. Reply with its exact project code and "
                "delivery deadline, citing the file name. Do not change the plan or brief.",
                "context": {"questions": [], "answers": {}},
                "attachmentContents": [
                    {"id": "verification", "name": "verification.pdf", "content": text}
                ],
            },
        )
    except HTTPException as error:
        print(f"Attachment provider check failed: {error.detail}")
        raise SystemExit(1) from None
    verified = "ORCHID-742" in result["reply"] and "17" in result["reply"]
    print(f"PDF text extracted: {len(text)} characters")
    print(f"Live provider used PDF evidence: {verified}; model: {result['model']}")
    if not verified:
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
