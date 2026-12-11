from getpass import getpass

from sqlalchemy import func, select

from app.config import get_settings
from app.database.base import Base
from app.database.models import User
from app.database.session import create_database_engine, create_session_factory
from app.utils.security import hash_password, require_jwt_secret


def main() -> None:
    settings = get_settings()
    require_jwt_secret(settings)
    engine = create_database_engine(settings.database_url)
    Base.metadata.create_all(bind=engine)
    session_factory = create_session_factory(engine)

    username = input("Admin username: ").strip()
    email = input("Admin email: ").strip().lower()
    password = getpass("Admin password (minimum 12 characters): ")
    confirmation = getpass("Confirm admin password: ")
    if len(username) < 3 or len(password) < 12:
        raise SystemExit("Username must be at least 3 characters and password at least 12.")
    if password != confirmation:
        raise SystemExit("Passwords do not match.")

    with session_factory() as db:
        existing_admins = db.scalar(
            select(func.count(User.id)).where(User.is_admin.is_(True))
        )
        if existing_admins:
            raise SystemExit("An administrator already exists; setup is restricted to the first admin.")
        admin = User(
            username=username,
            email=email,
            password_hash=hash_password(password),
            is_admin=True,
        )
        db.add(admin)
        db.commit()
    engine.dispose()
    print(f"Administrator {username!r} created.")


if __name__ == "__main__":
    main()
