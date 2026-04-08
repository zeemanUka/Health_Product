from fastapi import APIRouter

from app.api.routes.auth import router as auth_router
from app.api.routes.health import router as health_router
from app.api.routes.patients import router as patients_router
from app.api.routes.settings import router as settings_router
from app.api.routes.subscription import router as subscription_router
from app.api.routes.tags import router as tags_router
from app.api.routes.transforms import router as transforms_router
from app.api.routes.visits import router as visits_router


api_router = APIRouter()
api_router.include_router(health_router, tags=["health"])
api_router.include_router(auth_router)
api_router.include_router(settings_router)
api_router.include_router(subscription_router)
api_router.include_router(tags_router)
api_router.include_router(patients_router)
api_router.include_router(transforms_router)
api_router.include_router(visits_router)
