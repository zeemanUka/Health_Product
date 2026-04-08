from app.schemas.common import AppBaseModel


class TagListResponse(AppBaseModel):
    items: list[str]
