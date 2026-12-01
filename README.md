# EFRA SPORTS - Kinetic Performance Telemetry System

Sistema de periodização esportiva auto-gerenciada e telemetria de alto rendimento construído fielmente a partir das especificações de tela do Stitch MCP (**Projeto EFRA Training System**, Design System *Kinetic Performance*).

---

## 📁 Estrutura do Workspace

```text
/home/efraimfarias/Projects/EFRA
├── docker-compose.yml           # PostgreSQL 16 local (porta 5432)
├── backend/                     # Aplicação Java com Spring Boot 3
│   ├── pom.xml                  # Dependências: Spring Web, Data JPA, PostgreSQL, Validation, Lombok
│   ├── mvnw                     # Maven Wrapper
│   └── src/main/
│       ├── java/com/efra/training/
│       │   ├── EfraimTrainingApplication.java
│       │   ├── config/          # CorsConfig e DataInitializer (Seed fiel ao Stitch)
│       │   ├── controller/      # REST Controllers (Athletes, Workouts, Calendar, Auth)
│       │   ├── model/           # Entidades JPA (Athlete, AthleteBiometrics, MedicalRecord, WorkoutSession, etc.)
│       │   ├── repository/      # Spring Data JPA Repositories
│       │   └── service/         # Camada de serviços e regras de negócio de telemetria
│       └── resources/
│           ├── application.yml      # Conexão padrão ao PostgreSQL
│           └── application-dev.yml  # Perfil standalone com banco em memória H2
└── frontend/                    # Aplicação React 18 com Vite
    ├── package.json             # React, Vite, Lucide Icons, Axios
    ├── vite.config.js           # Proxy reverso para o backend Spring Boot (/api -> :8080)
    ├── index.html               # Fontes Google: Chivo, Hanken Grotesk, JetBrains Mono
    └── src/
        ├── index.css            # Design System Kinetic Performance (Tokens de cores e tipografia)
        ├── App.jsx              # Gestão de estado e alternância de telas
        ├── services/api.js      # Integração Axios com dados mock de contingência
        └── components/
            ├── Navbar.jsx               # Header técnico com atalhos e status do atleta
            ├── LoginView.jsx            # Tela 1: Login com Telemetry Engine v4.8 e métricas
            ├── WeeklyCalendarView.jsx   # Tela 2: Calendário Semanal 7 dias + Acumulador e Diagnóstico
            ├── MonthlyCalendarView.jsx  # Tela 3: Calendário Mensal com periodização e contagem Ironman 70.3
            ├── WorkoutEditModal.jsx     # Tela 4: Comparativo Target vs Garmin + Recalibração IA
            └── AthleteSettingsView.jsx  # Tela 5: Fisiologia, Anamnese, TUE WADA e Matriz de Disponibilidade
```

---

## 🚀 Como Executar

### 1. Subir o Banco de Dados PostgreSQL (Local)
```bash
docker compose up -d
```
* **Host**: `localhost:5432`
* **Banco**: `efra_training`
* **Usuário**: `efra_user`
* **Senha**: `efra_secret`

### 2. Iniciar o Backend (Spring Boot)
Com Java 17 ou 21 instalado:
```bash
cd backend
./mvnw spring-boot:run
```
> **Nota**: Ao iniciar pela primeira vez, o `DataInitializer` popula automaticamente o banco com os dados reais do atleta **Efraim Farias** extraídos do Stitch (limiares cardiopulmonares, treinos da Semana 36, anamnese e metas do Ironman 70.3).

### 3. Iniciar o Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Acesse no seu navegador: **`http://localhost:5173`**
