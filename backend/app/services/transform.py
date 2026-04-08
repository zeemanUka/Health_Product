import json
from collections.abc import Sequence
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

import httpx

from app.core.config import get_settings
from app.models.enums import TransformStatus
from app.schemas.transform import (
    DraftPatientEmailToolArgs,
    NoteTransformInput,
    StructuredConsultationToolArgs,
    TransformPreviewResponse,
)


class TransformServiceError(Exception):
    def __init__(self, detail: str, status_code: int = 502):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


class NoteTransformService:
    def __init__(
        self,
        api_key: str | None,
        model: str | None,
        api_url: str,
        timeout_seconds: float,
        site_url: str | None,
        app_name: str | None,
    ):
        self.api_key = api_key
        self.model = model
        self.api_url = api_url
        self.timeout_seconds = timeout_seconds
        self.site_url = site_url
        self.app_name = app_name

    def transform_note(self, payload: NoteTransformInput) -> TransformPreviewResponse:
        if not self.api_key or not self.model:
            raise TransformServiceError(
                "OpenRouter is not configured",
                status_code=503,
            )

        messages: list[dict[str, Any]] = [
            {
                "role": "system",
                "content": (
                    "You transform clinician consultation notes into structured outputs. "
                    "Always use the provided tools. Never invent facts. Use empty lists or null-like omissions only when the notes do not support an answer. "
                    "Write patient-facing outputs in plain, reassuring language without medical jargon when possible."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Patient name: {payload.patient_name}\n"
                    f"Patient email: {payload.patient_email or 'Not provided'}\n"
                    f"Date of visit: {payload.date_of_visit.isoformat()}\n"
                    f"Raw consultation notes:\n{payload.raw_notes}"
                ),
            },
        ]

        structured_result: StructuredConsultationToolArgs | None = None
        email_result: DraftPatientEmailToolArgs | None = None

        for _ in range(4):
            response = self._send_chat_completion(messages)
            message = self._extract_message(response)
            tool_calls = message.get("tool_calls") or []

            assistant_message: dict[str, Any] = {"role": "assistant"}
            if message.get("content") is not None:
                assistant_message["content"] = message.get("content")
            if tool_calls:
                assistant_message["tool_calls"] = tool_calls
            messages.append(assistant_message)

            if not tool_calls:
                break

            for tool_call in tool_calls:
                tool_name, tool_result = self._execute_tool_call(tool_call)
                if tool_name == "structure_consultation_note":
                    structured_result = tool_result
                if tool_name == "draft_patient_email":
                    email_result = tool_result

                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tool_call["id"],
                        "content": tool_result.model_dump_json(),
                    }
                )

            if structured_result is not None and email_result is not None:
                break

        if structured_result is None or email_result is None:
            raise TransformServiceError(
                "OpenRouter did not return both required tool results",
                status_code=502,
            )

        transformed_at = datetime.now(timezone.utc)
        return TransformPreviewResponse(
            structured_data=structured_result.model_dump(mode="json"),
            patient_summary=email_result.patient_summary,
            next_steps=format_next_steps(email_result.next_steps),
            next_step_items=email_result.next_steps,
            email_subject=email_result.subject,
            email_body=email_result.body,
            transform_status=TransformStatus.completed,
            transformed_at=transformed_at,
            model=self.model,
        )

    def _send_chat_completion(
        self,
        messages: Sequence[dict[str, Any]],
    ) -> dict[str, Any]:
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        if self.site_url:
            headers["HTTP-Referer"] = self.site_url
        if self.app_name:
            headers["X-Title"] = self.app_name

        body = {
            "model": self.model,
            "messages": list(messages),
            "tools": build_tool_definitions(),
            "tool_choice": "required",
            "parallel_tool_calls": False,
            "temperature": 0.2,
            "max_completion_tokens": 1400,
        }

        try:
            response = httpx.post(
                self.api_url,
                headers=headers,
                json=body,
                timeout=self.timeout_seconds,
            )
            response.raise_for_status()
        except httpx.TimeoutException as exc:
            raise TransformServiceError(
                "OpenRouter request timed out",
                status_code=504,
            ) from exc
        except httpx.HTTPStatusError as exc:
            raise TransformServiceError(
                extract_openrouter_error(exc.response),
                status_code=map_openrouter_status_code(exc.response.status_code),
            ) from exc
        except httpx.HTTPError as exc:
            raise TransformServiceError(
                "OpenRouter request failed",
                status_code=502,
            ) from exc

        try:
            return response.json()
        except ValueError as exc:
            raise TransformServiceError(
                "OpenRouter returned a non-JSON response",
                status_code=502,
            ) from exc

    def _extract_message(self, response: dict[str, Any]) -> dict[str, Any]:
        choices = response.get("choices")
        if not isinstance(choices, list) or not choices:
            raise TransformServiceError(
                "OpenRouter response did not contain any choices",
                status_code=502,
            )

        choice = choices[0]
        if not isinstance(choice, dict):
            raise TransformServiceError(
                "OpenRouter returned an invalid choice payload",
                status_code=502,
            )

        message = choice.get("message")
        if not isinstance(message, dict):
            raise TransformServiceError(
                "OpenRouter response did not include a message payload",
                status_code=502,
            )
        return message

    def _execute_tool_call(
        self,
        tool_call: dict[str, Any],
    ) -> tuple[str, StructuredConsultationToolArgs | DraftPatientEmailToolArgs]:
        function_payload = tool_call.get("function")
        if not isinstance(function_payload, dict):
            raise TransformServiceError(
                "OpenRouter returned an invalid tool payload",
                status_code=502,
            )

        tool_name = function_payload.get("name")
        arguments = function_payload.get("arguments")

        if not isinstance(tool_name, str) or not isinstance(arguments, str):
            raise TransformServiceError(
                "OpenRouter returned malformed tool call arguments",
                status_code=502,
            )

        try:
            parsed_arguments = json.loads(arguments)
        except json.JSONDecodeError as exc:
            raise TransformServiceError(
                "OpenRouter returned invalid JSON tool arguments",
                status_code=502,
            ) from exc

        try:
            if tool_name == "structure_consultation_note":
                return tool_name, StructuredConsultationToolArgs.model_validate(
                    parsed_arguments
                )
            if tool_name == "draft_patient_email":
                return tool_name, DraftPatientEmailToolArgs.model_validate(
                    parsed_arguments
                )
        except Exception as exc:
            raise TransformServiceError(
                "OpenRouter returned invalid tool argument fields",
                status_code=502,
            ) from exc

        raise TransformServiceError(
            "OpenRouter requested an unknown tool",
            status_code=502,
        )


def build_tool_definitions() -> list[dict[str, Any]]:
    return [
        {
            "type": "function",
            "function": {
                "name": "structure_consultation_note",
                "description": (
                    "Extract a faithful structured representation of the consultation note using only information grounded in the raw note."
                ),
                "parameters": StructuredConsultationToolArgs.model_json_schema(),
            },
        },
        {
            "type": "function",
            "function": {
                "name": "draft_patient_email",
                "description": (
                    "Write a patient-friendly follow-up email draft with a clear summary and actionable next steps."
                ),
                "parameters": DraftPatientEmailToolArgs.model_json_schema(),
            },
        },
    ]


def format_next_steps(items: Sequence[str]) -> str:
    return "\n".join(f"- {item}" for item in items)


def extract_openrouter_error(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError:
        return "OpenRouter request failed"

    if isinstance(payload, dict):
        error = payload.get("error")
        if isinstance(error, dict):
            message = error.get("message")
            if isinstance(message, str) and message.strip():
                return message.strip()
        message = payload.get("message")
        if isinstance(message, str) and message.strip():
            return message.strip()

    return "OpenRouter request failed"


def map_openrouter_status_code(status_code: int) -> int:
    if status_code in {401, 402, 403, 429, 500, 502, 503, 504}:
        return 503
    return 502


@lru_cache
def get_note_transform_service() -> NoteTransformService:
    settings = get_settings()
    return NoteTransformService(
        api_key=settings.openrouter_api_key,
        model=settings.openrouter_model,
        api_url=settings.openrouter_api_url,
        timeout_seconds=settings.openrouter_timeout_seconds,
        site_url=settings.openrouter_site_url,
        app_name=settings.openrouter_app_name,
    )
