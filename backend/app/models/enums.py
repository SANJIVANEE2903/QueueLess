from enum import Enum


class UserRole(str, Enum):
    CUSTOMER = "customer"
    STAFF = "staff"
    BUSINESS_OWNER = "business_owner"
    ADMIN = "admin"


class QueueStatus(str, Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    CLOSED = "closed"


class TokenStatus(str, Enum):
    WAITING = "waiting"
    CALLED = "called"
    SERVING = "serving"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    SKIPPED = "skipped"


class QueueEventType(str, Enum):
    QUEUE_CREATED = "queue_created"
    QUEUE_PAUSED = "queue_paused"
    QUEUE_RESUMED = "queue_resumed"
    QUEUE_CLOSED = "queue_closed"
    TOKEN_ISSUED = "token_issued"
    TOKEN_CALLED = "token_called"
    TOKEN_RECALLED = "token_recalled"
    TOKEN_SERVING = "token_serving"
    TOKEN_COMPLETED = "token_completed"
    TOKEN_SKIPPED = "token_skipped"
    TOKEN_CANCELLED = "token_cancelled"


class NotificationType(str, Enum):
    TOKEN_ISSUED = "token_issued"
    TOKEN_CALLED = "token_called"
    LONG_WAIT_ALERT = "long_wait_alert"
    QUEUE_STATUS = "queue_status"
