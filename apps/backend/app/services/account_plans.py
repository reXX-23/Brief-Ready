from app.repositories.workspaces import WorkspaceRepository

FREE_TEMPLATE = "Fashion shopping app"


class AccountPlans:
    def __init__(self, repository: WorkspaceRepository):
        self.repository = repository
        self._account = None

    async def get(self):
        if self._account is None:
            self._account = await self.repository.request("POST", "rpc/account_plan", body={})
        return self._account

    async def allows(self, feature: str):
        return (await self.get()).get(feature) is True

    async def require(self, feature: str):
        await self.repository.request(
            "POST", "rpc/require_plan_feature", body={"p_feature": feature}
        )

    async def reserve(self, key: str, secret: str):
        return await self.repository.request(
            "POST", "rpc/reserve_ai_prompt", body={"p_key": key, "p_secret": secret}
        )

    async def refund(self, key: str, secret: str):
        await self.repository.request(
            "POST", "rpc/refund_ai_prompt", body={"p_key": key, "p_secret": secret}
        )
