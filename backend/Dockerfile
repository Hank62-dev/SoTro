# Build context: thư mục backend/ (Render: Root Directory = backend)
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Restore trước để cache layer khi chỉ đổi code
COPY global.json RentBill.sln ./
COPY RentBill.Api/RentBill.Api.csproj RentBill.Api/
COPY RentBill.Business/RentBill.Business.csproj RentBill.Business/
COPY RentBill.Data/RentBill.Data.csproj RentBill.Data/
RUN dotnet restore RentBill.Api/RentBill.Api.csproj

COPY . .
RUN dotnet publish RentBill.Api/RentBill.Api.csproj -c Release -o /app --no-restore \
 # appsettings.json bị gitignore → dùng file mẫu (không chứa bí mật) làm cấu hình nền;
 # STK, API key... truyền qua biến môi trường (VD: Sepay__WebhookApiKey).
 && cp RentBill.Api/appsettings.example.json /app/appsettings.json \
 && rm -f /app/appsettings.example.json /app/appsettings.Development.json

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_ENVIRONMENT=Production
USER app
# Render cấp cổng qua biến PORT (mặc định 10000); chạy local không có PORT thì dùng 8080.
ENTRYPOINT ["sh", "-c", "ASPNETCORE_HTTP_PORTS=${PORT:-8080} exec dotnet RentBill.Api.dll"]
