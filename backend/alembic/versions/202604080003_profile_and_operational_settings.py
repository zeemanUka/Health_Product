from alembic import op
import sqlalchemy as sa


revision = "202604080003"
down_revision = "202604080002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("user_accounts") as batch_op:
        batch_op.add_column(sa.Column("clinician_title", sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column("practice_name", sa.String(length=255), nullable=True))
        batch_op.add_column(
            sa.Column(
                "transforms_enabled",
                sa.Boolean(),
                nullable=False,
                server_default=sa.true(),
            )
        )
        batch_op.add_column(
            sa.Column(
                "patient_email_enabled",
                sa.Boolean(),
                nullable=False,
                server_default=sa.true(),
            )
        )


def downgrade() -> None:
    with op.batch_alter_table("user_accounts") as batch_op:
        batch_op.drop_column("patient_email_enabled")
        batch_op.drop_column("transforms_enabled")
        batch_op.drop_column("practice_name")
        batch_op.drop_column("clinician_title")
