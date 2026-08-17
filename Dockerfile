# syntax=docker/dockerfile:1

FROM node:22-alpine AS web-build
WORKDIR /src/web

RUN corepack enable
COPY web/package.json web/pnpm-lock.yaml web/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY web/ ./
RUN pnpm build

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS api-build
WORKDIR /src

COPY Directory.Build.props ./
COPY src/LumenCase.Api/LumenCase.Api.csproj src/LumenCase.Api/
RUN dotnet restore src/LumenCase.Api/LumenCase.Api.csproj

COPY src/LumenCase.Api/ src/LumenCase.Api/
RUN dotnet publish src/LumenCase.Api/LumenCase.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_HTTP_PORTS=8080 \
    ConnectionStrings__LumenCase="Data Source=/data/lumencase.db"

RUN mkdir /data && chown "$APP_UID:$APP_UID" /data

COPY --from=api-build /app/publish ./
COPY --from=web-build /src/web/dist ./wwwroot

USER $APP_UID
EXPOSE 8080

ENTRYPOINT ["dotnet", "LumenCase.Api.dll"]
