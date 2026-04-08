from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import SubscribedCurrentUser
from app.schemas.transform import (
    NoteTransformInput,
    TransformPreviewRequest,
    TransformPreviewResponse,
)
from app.services.transform import (
    NoteTransformService,
    TransformServiceError,
    get_note_transform_service,
)
from app.services.settings import require_transforms_enabled


router = APIRouter(prefix="/transforms", tags=["transforms"])
TransformServiceDependency = Annotated[
    NoteTransformService, Depends(get_note_transform_service)
]


@router.post("/preview", response_model=TransformPreviewResponse)
def preview_transform(
    payload: TransformPreviewRequest,
    current_user: SubscribedCurrentUser,
    transform_service: TransformServiceDependency,
) -> TransformPreviewResponse:
    require_transforms_enabled(current_user)
    transform_input = NoteTransformInput.model_validate(payload.model_dump())

    try:
        return transform_service.transform_note(transform_input)
    except TransformServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
