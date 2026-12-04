import os
from typing import List

try:
    from pydantic_settings import BaseSettings
except ImportError:
    class BaseSettings:
        def __init__(self, **kwargs):
            for k, v in self.__class__.__dict__.items():
                if not k.startswith("_") and not callable(v) and not isinstance(v, property):
                    setattr(self, k, os.getenv(k, v))


class Settings(BaseSettings):
    APP_NAME: str = "FINVEST AI Enterprise"
    APP_VERSION: str = "2.0.0"
    APP_ENV: str = "development"
    DATA_MODE: str = "dev_sample"
    SECRET_KEY: str = "finvest-ai-v2-dev-secret-key"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    DATABASE_URL: str = "sqlite:///./finvest_ai.db"
    REDIS_URL: str = "redis://localhost:6379/0"
    GEMINI_API_KEY: str = ""
    TWELVE_DATA_API_KEY: str = ""
    ALPHA_VANTAGE_API_KEY: str = ""
    ZERODHA_KITE_API_KEY: str = ""
    UPSTOX_API_KEY: str = ""
    ANGEL_ONE_API_KEY: str = ""
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
