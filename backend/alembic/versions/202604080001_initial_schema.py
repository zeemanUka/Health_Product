from alembic import op
import sqlalchemy as sa


revision = "202604080001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    subscription_status = sa.Enum(
        "inactive",
        "active",
        "suspended",
        name="subscriptionstatus",
        native_enum=False,
    )
    transform_status = sa.Enum(
        "pending",
        "completed",
        "failed",
        name="transformstatus",
        native_enum=False,
    )
    email_status = sa.Enum(
        "draft",
        "sent",
        "failed",
        name="emailstatus",
        native_enum=False,
    )

    op.create_table(
        "user_accounts",
        sa.Column("clerk_user_id", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("first_name", sa.String(length=255), nullable=True),
        sa.Column("last_name", sa.String(length=255), nullable=True),
        sa.Column("display_name", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("clerk_user_id", name="pk_user_accounts"),
    )
    op.create_table(
        "patients",
        sa.Column("clerk_user_id", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("last_visit_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["clerk_user_id"],
            ["user_accounts.clerk_user_id"],
            name="fk_patients_clerk_user_id_user_accounts",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_patients"),
    )
    op.create_index("ix_patients_clerk_user_id", "patients", ["clerk_user_id"], unique=False)
    op.create_index("ix_patients_email", "patients", ["email"], unique=False)
    op.create_index("ix_patients_last_visit_at", "patients", ["last_visit_at"], unique=False)
    op.create_index("ix_patients_name", "patients", ["name"], unique=False)

    op.create_table(
        "tags",
        sa.Column("clerk_user_id", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["clerk_user_id"],
            ["user_accounts.clerk_user_id"],
            name="fk_tags_clerk_user_id_user_accounts",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_tags"),
        sa.UniqueConstraint("clerk_user_id", "name", name="uq_tags_clerk_user_id_name"),
    )
    op.create_index("ix_tags_clerk_user_id", "tags", ["clerk_user_id"], unique=False)

    op.create_table(
        "subscriptions",
        sa.Column("clerk_user_id", sa.String(length=255), nullable=False),
        sa.Column("status", subscription_status, nullable=False),
        sa.Column("plan_name", sa.String(length=100), nullable=True),
        sa.Column("activated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["clerk_user_id"],
            ["user_accounts.clerk_user_id"],
            name="fk_subscriptions_clerk_user_id_user_accounts",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_subscriptions"),
        sa.UniqueConstraint("clerk_user_id", name="uq_subscriptions_clerk_user_id"),
    )

    op.create_table(
        "patient_tags",
        sa.Column("patient_id", sa.String(length=36), nullable=False),
        sa.Column("tag_id", sa.String(length=36), nullable=False),
        sa.ForeignKeyConstraint(
            ["patient_id"],
            ["patients.id"],
            name="fk_patient_tags_patient_id_patients",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tag_id"],
            ["tags.id"],
            name="fk_patient_tags_tag_id_tags",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("patient_id", "tag_id", name="pk_patient_tags"),
    )

    op.create_table(
        "visits",
        sa.Column("patient_id", sa.String(length=36), nullable=False),
        sa.Column("date_of_visit", sa.Date(), nullable=False),
        sa.Column("raw_notes", sa.Text(), nullable=False),
        sa.Column("structured_data", sa.JSON(), nullable=True),
        sa.Column("patient_summary", sa.Text(), nullable=True),
        sa.Column("next_steps", sa.Text(), nullable=True),
        sa.Column("email_subject", sa.String(length=255), nullable=True),
        sa.Column("email_body", sa.Text(), nullable=True),
        sa.Column("transform_status", transform_status, nullable=False),
        sa.Column("transformed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("email_status", email_status, nullable=False),
        sa.Column("email_sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["patient_id"],
            ["patients.id"],
            name="fk_visits_patient_id_patients",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_visits"),
    )
    op.create_index("ix_visits_date_of_visit", "visits", ["date_of_visit"], unique=False)
    op.create_index("ix_visits_patient_id", "visits", ["patient_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_visits_patient_id", table_name="visits")
    op.drop_index("ix_visits_date_of_visit", table_name="visits")
    op.drop_table("visits")
    op.drop_table("patient_tags")
    op.drop_table("subscriptions")
    op.drop_index("ix_tags_clerk_user_id", table_name="tags")
    op.drop_table("tags")
    op.drop_index("ix_patients_name", table_name="patients")
    op.drop_index("ix_patients_last_visit_at", table_name="patients")
    op.drop_index("ix_patients_email", table_name="patients")
    op.drop_index("ix_patients_clerk_user_id", table_name="patients")
    op.drop_table("patients")
    op.drop_table("user_accounts")
