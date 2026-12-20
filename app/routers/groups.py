import random
import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models, schemas


router = APIRouter(prefix="/api/groups", tags=["groups"])

MIN_MEMBERS = 3


def make_code() -> str:
    return secrets.token_urlsafe(8)

def get_group_or_404(invite_code: str, db: Session) -> models.Group:
    group = db.query(models.Group).filter(models.Group.invite_code == invite_code).first()
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    return group


@router.post("", response_model=schemas.GroupCreated, status_code=201)
def create_group(data: schemas.GroupCreate, db: Session = Depends(get_db)):
    group = models.Group(
        name=data.name,
        budget=data.budget,
        invite_code=make_code(),
        admin_code=make_code(),
    )
    db.add(group)
    db.commit()
    db.refresh(group)
    return group



@router.get("/{invite_code}", response_model=schemas.GroupDetail)
def get_group(invite_code: str, db: Session = Depends(get_db)):
    return get_group_or_404(invite_code, db)


@router.post("/{invite_code}/join", response_model=schemas.MemberJoined, status_code=201)
def join_group(invite_code: str, data: schemas.MemberJoin, db: Session = Depends(get_db)):
    group = get_group_or_404(invite_code, db)

    if group.is_drawn:
        raise HTTPException(status_code=400, detail="Names are already drawn, you can't join now")

    for m in group.members:
        if m.name.lower() == data.name.lower():
            raise HTTPException(status_code=400, detail="This name is already taken in the group")

    member = models.Member(
        group_id=group.id,
        name=data.name,
        address=data.address,
        secret_code=make_code(),
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return member



@router.post("/{invite_code}/draw", response_model=schemas.GroupPublic)
def draw_names(invite_code: str, data: schemas.AdminCode, db: Session = Depends(get_db)):
    group = get_group_or_404(invite_code, db)

    if data.admin_code != group.admin_code:
        raise HTTPException(status_code=403, detail="Only the group admin can draw names")

    if group.is_drawn:
        raise HTTPException(status_code=400, detail="Names are already drawn")

    people = list(group.members)
    if len(people) < MIN_MEMBERS:
        raise HTTPException(status_code=400, detail=f"Need at least {MIN_MEMBERS} members to draw")

    random.shuffle(people)
    for i, giver in enumerate(people):
        giver.receiver_id = people[(i + 1) % len(people)].id

    group.is_drawn = True
    db.commit()
    db.refresh(group)
    return group


@router.post("/{invite_code}/admin", response_model=schemas.AdminView)
def admin_view(invite_code: str, data: schemas.AdminCode, db: Session = Depends(get_db)):
    group = get_group_or_404(invite_code, db)

    if data.admin_code != group.admin_code:
        raise HTTPException(status_code=403, detail="Wrong admin code")

    return group