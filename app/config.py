from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "mysql+pymysql://root:root@localhost:3306/sales_report"
    jwt_secret_key: str = "dev-secret-key"
    jwt_algorithm: str = "HS256"
    jwt_expire_seconds: int = 86400

    model_config = {"env_file": ".env"}


settings = Settings()
