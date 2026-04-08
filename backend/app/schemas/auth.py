from pydantic import BaseModel


class CurrentUserResponse(BaseModel):
    clerk_user_id: str
    email: str | None
    first_name: str | None
    last_name: str | None
    display_name: str | None
    subscription_status: str | None
