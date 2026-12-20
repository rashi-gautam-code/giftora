from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models, schemas

router = APIRouter(prefix="/api/members", tags=["members"])

MAX_WISHES = 3


def get_member_or_404(secret_code: str, db: Session) -> models.Member:
    member = db.query(models.Member).filter(models.Member.secret_code == secret_code).first()
    if member is None:
        raise HTTPException(status_code=404, detail="Member not found")
    return member



@router.get("/{secret_code}/wishes", response_model=list[schemas.WishOut])
def list_wishes(secret_code: str, db: Session = Depends(get_db)):
    member = get_member_or_404(secret_code, db)
    return member.wishes


@router.post("/{secret_code}/wishes", response_model=schemas.WishOut, status_code=201)
def add_wish(secret_code: str, data: schemas.WishCreate, db: Session = Depends(get_db)):
    member = get_member_or_404(secret_code, db)

    if len(member.wishes) >= MAX_WISHES:
        raise HTTPException(status_code=400, detail=f"You can add only {MAX_WISHES} wishes")

    if data.price > member.group.budget:
        raise HTTPException(
            status_code=400,
            detail=f"Price is over the group budget of ₹{member.group.budget}",
        )

    wish = models.Wish(
        member_id=member.id,
        title=data.title,
        link=data.link,
        price=data.price,
    )
    db.add(wish)
    db.commit()
    db.refresh(wish)
    return wish



@router.delete("/{secret_code}/wishes/{wish_id}", status_code=204)
def delete_wish(secret_code: str, wish_id: int, db: Session = Depends(get_db)):
    member = get_member_or_404(secret_code, db)

    wish = (
        db.query(models.Wish)
        .filter(models.Wish.id == wish_id, models.Wish.member_id == member.id)
        .first()
    )
    if wish is None:
        raise HTTPException(status_code=404, detail="Wish not found")

    db.delete(wish)
    db.commit()

    

@router.get("/{secret_code}", response_model=schemas.MemberMe)
def get_me(secret_code: str, db: Session = Depends(get_db)):
    return get_member_or_404(secret_code, db)


@router.post("/{secret_code}/spin", response_model=schemas.ReceiverOut)
def spin(secret_code: str, db: Session = Depends(get_db)):
    member = get_member_or_404(secret_code, db)

    if not member.group.is_drawn:
        raise HTTPException(status_code=400, detail="Wait! The admin hasn't drawn names yet")

    receiver = db.get(models.Member, member.receiver_id)

    member.has_spun = True
    db.commit()
    return receiver


@router.post("/{secret_code}/gift-sent", response_model=schemas.MemberMe)
def mark_gift_sent(secret_code: str, db: Session = Depends(get_db)):
    member = get_member_or_404(secret_code, db)

    if not member.has_spun:
        raise HTTPException(status_code=400, detail="Spin the wheel first to find your person")

    member.gift_sent = True
    db.commit()
    db.refresh(member)
    return member