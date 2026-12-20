from pydantic import BaseModel, ConfigDict, Field


# ---------- GROUP ----------

class GroupCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    budget: int = Field(gt=0, le=100000)


class GroupCreated(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    budget: int
    invite_code: str
    admin_code: str


class GroupPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    budget: int
    is_drawn: bool

    # ---------- MEMBER ----------

class MemberJoin(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    address: str | None = Field(default=None, max_length=500)


class MemberJoined(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    secret_code: str


class MemberPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    has_spun: bool

    # ---------- WISH ----------

class WishCreate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    link: str | None = Field(default=None, max_length=500)
    price: int = Field(gt=0)


class WishOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    link: str | None
    price: int

# ---------- GROUP + MEMBERS ----------

class GroupDetail(GroupPublic):
    members: list[MemberPublic]
    

# ---------- ADMIN ----------

class AdminCode(BaseModel):
    admin_code: str
    

# ---------- REVEAL & STATUS ----------

class ReceiverOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    address: str | None
    wishes: list[WishOut]


class MemberMe(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    has_spun: bool
    gift_sent: bool
    group: GroupDetail


class MemberStatus(MemberPublic):
    gift_sent: bool


class AdminView(GroupCreated):
    is_drawn: bool
    members: list[MemberStatus]