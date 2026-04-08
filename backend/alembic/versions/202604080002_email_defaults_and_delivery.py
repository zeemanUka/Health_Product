from alembic import op
import sqlalchemy as sa


revision = "202604080002"
down_revision = "202604080001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("user_accounts") as batch_op:
        batch_op.add_column(sa.Column("email_sender_name", sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column("email_sender_email", sa.String(length=255), nullable=True))

    with op.batch_alter_table("visits") as batch_op:
        batch_op.add_column(
            sa.Column("email_provider_message_id", sa.String(length=255), nullable=True)
        )


def downgrade() -> None:
    with op.batch_alter_table("visits") as batch_op:
        batch_op.drop_column("email_provider_message_id")

    with op.batch_alter_table("user_accounts") as batch_op:
        batch_op.drop_column("email_sender_email")
        batch_op.drop_column("email_sender_name")
