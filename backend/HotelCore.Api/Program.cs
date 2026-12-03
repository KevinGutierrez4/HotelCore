using System.Text;
using HotelCore.Api.Data;
using HotelCore.Api.Hubs;
using HotelCore.Api.Infrastructure;
using HotelCore.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// ── Base de datos ──
builder.Services.AddDbContext<HotelDbContext>(o => o.UseSqlServer(cfg.GetConnectionString("HotelCore")));

// ── Seguridad JWT ──
builder.Services.Configure<JwtOpciones>(cfg.GetSection("Jwt"));
var jwt = cfg.GetSection("Jwt").Get<JwtOpciones>()!;
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = jwt.Emisor,
        ValidateAudience = true, ValidAudience = jwt.Audiencia,
        ValidateLifetime = true, ClockSkew = TimeSpan.FromMinutes(1),
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Clave)),
    };
    // SignalR envía el token por query string (los WebSockets no admiten cabeceras personalizadas)
    o.Events = new JwtBearerEvents
    {
        OnMessageReceived = ctx =>
        {
            var token = ctx.Request.Query["access_token"];
            if (!string.IsNullOrEmpty(token) && ctx.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                ctx.Token = token;
            return Task.CompletedTask;
        },
    };
});
builder.Services.AddAuthorization();

// ── Servicios de la aplicación ──
builder.Services.AddScoped<JwtService>();
builder.Services.AddScoped<ReservaService>();
builder.Services.AddScoped<Notificador>();
builder.Services.AddSingleton<DocumentosService>();
builder.Services.AddSingleton<AlmacenArchivos>();
builder.Services.AddExceptionHandler<ManejadorErrores>();
builder.Services.AddProblemDetails();
builder.Services.AddSignalR();
builder.Services.AddControllers();

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(cfg.GetSection("Cors:Origenes").Get<string[]>() ?? ["http://localhost:5173"])
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

// ── Documentación OpenAPI + Swagger UI ──
builder.Services.AddOpenApi(o => o.AddDocumentTransformer((doc, _, _) =>
{
    doc.Info = new OpenApiInfo
    {
        Title = "HotelCore API", Version = "v1",
        Description = "API RESTful del Sistema Web de Gestión Integral de Reservas, Habitaciones y Servicios Hoteleros.",
    };
    doc.Components ??= new OpenApiComponents();
    doc.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
    doc.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT",
        Description = "Inicie sesión en /api/auth/login y pegue aquí el token.",
    };
    doc.Security ??= [];
    doc.Security.Add(new OpenApiSecurityRequirement { [new OpenApiSecuritySchemeReference("Bearer", doc)] = [] });
    return Task.CompletedTask;
}));

var app = builder.Build();

// ── Migraciones + datos de demostración ──
// "dotnet run -- --reset" borra la BD y la vuelve a crear con datos frescos (útil antes de una presentación).
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<HotelDbContext>();
    if (args.Contains("--reset"))
    {
        app.Logger.LogWarning("--reset: eliminando y recreando la base de datos de demostración…");
        await db.Database.EnsureDeletedAsync();
    }
    await db.Database.MigrateAsync();
    await DbSeeder.SembrarAsync(db);
}

app.UseExceptionHandler();
app.UseCors();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();

app.MapOpenApi();
app.UseSwaggerUI(o =>
{
    o.SwaggerEndpoint("/openapi/v1.json", "HotelCore API v1");
    o.RoutePrefix = "swagger";
    o.DocumentTitle = "HotelCore API";
});

app.MapControllers();
app.MapHub<HotelHub>("/hubs/hotel");
app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();

app.Run();
