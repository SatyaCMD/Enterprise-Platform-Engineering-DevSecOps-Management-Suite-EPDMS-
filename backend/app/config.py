from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "Enterprise Platform Engineering & DevSecOps Management Suite (EPDMS)"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "supersecretkeyforepdmsenterprisepsd123!"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    BACKEND_CORS_ORIGINS: List[str] = ["*"]
    DATABASE_URL: str = "sqlite:///./epdms.db"
    
    # Integrations simulation config
    JIRA_MOCK: bool = True
    SERVICENOW_MOCK: bool = True
    VAULT_MOCK: bool = True
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

settings = Settings()
