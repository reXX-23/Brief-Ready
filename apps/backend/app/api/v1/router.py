from fastapi import APIRouter

from app.api.v1.routes.account_plans import router as account_plans_router
from app.api.v1.routes.auth import router as auth_router
from app.api.v1.routes.health import router as health_router
from app.api.v1.routes.invitations import router as invitations_router
from app.api.v1.routes.mcp import router as mcp_router
from app.api.v1.routes.oauth import router as oauth_router
from app.api.v1.routes.planning import router as planning_router
from app.api.v1.routes.setup import router as setup_router
from app.api.v1.routes.workspaces import router as workspaces_router

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(account_plans_router)
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(oauth_router)
api_router.include_router(mcp_router)
api_router.include_router(setup_router)
api_router.include_router(workspaces_router)
api_router.include_router(planning_router)
api_router.include_router(invitations_router)
