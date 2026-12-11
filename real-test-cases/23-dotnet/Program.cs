var app = WebApplication.Create(args);
app.MapGet("/", () => "hola");
app.Run();
