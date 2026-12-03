using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using QRCoder;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace HotelCore.Api.Services;

/// <summary>Generación de códigos QR (QRCoder) y comprobantes PDF (QuestPDF).</summary>
public class DocumentosService
{
    private const string Hotel = "HotelCore";
    private const string Direccion = "Av. América #1250 · Cochabamba, Bolivia · +591 4 4123456";
    private static readonly string Marca = "#4F46E5";
    private static readonly string Tenue = "#6B7280";

    public byte[] Qr(string contenido, int pixelesPorModulo = 12)
    {
        using var gen = new QRCodeGenerator();
        using var data = gen.CreateQrCode(contenido, QRCodeGenerator.ECCLevel.Q);
        return new PngByteQRCode(data).GetGraphic(pixelesPorModulo);
    }

    // ───────────── (1) Comprobante de reserva con QR ─────────────
    public byte[] ComprobanteReserva(ReservaDto r)
    {
        var qr = Qr(r.CodigoQR);
        return Document.Create(doc => doc.Page(p =>
        {
            Pagina(p);
            p.Header().Element(c => Encabezado(c, "Comprobante de Reserva", r.CodigoQR));
            p.Content().PaddingVertical(16).Column(col =>
            {
                col.Spacing(14);
                col.Item().Row(row =>
                {
                    row.RelativeItem().Column(c =>
                    {
                        c.Spacing(4);
                        c.Item().Text("Huésped").FontColor(Tenue).FontSize(9);
                        c.Item().Text(r.Huesped.NombreCompleto).Bold().FontSize(14);
                        c.Item().Text($"Documento: {r.Huesped.DocumentoIdentidad}");
                        if (r.Huesped.Telefono is not null) c.Item().Text($"Teléfono: {r.Huesped.Telefono}");
                        c.Item().PaddingTop(10).Text("Estadía").FontColor(Tenue).FontSize(9);
                        c.Item().Text($"{r.FechaEntrada:dd/MM/yyyy}  →  {r.FechaSalida:dd/MM/yyyy}").Bold().FontSize(13);
                        c.Item().Text($"{r.Noches} noche(s) · {r.CantidadHuespedes} persona(s)");
                        c.Item().Text($"Estado: {r.Estado}");
                    });
                    row.ConstantItem(170).Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Column(c =>
                    {
                        c.Item().Image(qr);
                        c.Item().PaddingTop(4).AlignCenter().Text(r.CodigoQR).Bold().FontSize(11).LetterSpacing(0.05f);
                        c.Item().AlignCenter().Text("Presente este código en recepción").FontSize(7).FontColor(Tenue);
                    });
                });

                col.Item().Element(c => TablaHabitaciones(c, r));
                col.Item().Element(c => Totales(c, r.Cuenta));
                col.Item().Background("#EEF2FF").Padding(10).Text(t =>
                {
                    t.Span("Check-in exprés: ").Bold().FontColor(Marca);
                    t.Span("al llegar, muestre este QR desde su celular o impreso. Check-in desde 14:00, check-out hasta 12:00.");
                });
            });
            p.Footer().Element(Pie);
        })).GeneratePdf();
    }

    // ───────────── (2) Estado de cuenta / Recibo final ─────────────
    public byte[] EstadoCuenta(ReservaDto r)
    {
        return Document.Create(doc => doc.Page(p =>
        {
            Pagina(p);
            p.Header().Element(c => Encabezado(c, r.Estado == EstadoReserva.Finalizada ? "Recibo Final de Estadía" : "Estado de Cuenta", r.CodigoQR));
            p.Content().PaddingVertical(16).Column(col =>
            {
                col.Spacing(14);
                col.Item().Row(row =>
                {
                    row.RelativeItem().Column(c =>
                    {
                        c.Item().Text("Huésped").FontColor(Tenue).FontSize(9);
                        c.Item().Text(r.Huesped.NombreCompleto).Bold().FontSize(13);
                        c.Item().Text($"Doc.: {r.Huesped.DocumentoIdentidad}");
                    });
                    row.RelativeItem().AlignRight().Column(c =>
                    {
                        c.Item().AlignRight().Text("Estadía").FontColor(Tenue).FontSize(9);
                        c.Item().AlignRight().Text($"{r.FechaEntrada:dd/MM/yyyy} → {r.FechaSalida:dd/MM/yyyy}").Bold();
                        if (r.FechaCheckIn is not null) c.Item().AlignRight().Text($"Check-in: {r.FechaCheckIn:dd/MM/yyyy HH:mm}").FontSize(9);
                        if (r.FechaCheckOut is not null) c.Item().AlignRight().Text($"Check-out: {r.FechaCheckOut:dd/MM/yyyy HH:mm}").FontSize(9);
                    });
                });

                col.Item().Element(c => TablaHabitaciones(c, r));

                var consumos = r.Consumos.Where(x => !x.Anulado).ToList();
                if (consumos.Count > 0)
                {
                    col.Item().Text("Consumos y servicios adicionales").Bold();
                    col.Item().Table(t =>
                    {
                        t.ColumnsDefinition(c => { c.RelativeColumn(2); c.RelativeColumn(4); c.RelativeColumn(1); c.RelativeColumn(2); c.RelativeColumn(2); });
                        Cabecera(t, "Fecha", "Servicio", "Cant.", "P. unit.", "Subtotal");
                        foreach (var x in consumos)
                        {
                            Celda(t, x.Fecha.ToString("dd/MM HH:mm")); Celda(t, x.Servicio); Celda(t, x.Cantidad.ToString(), true);
                            Celda(t, $"{x.PrecioUnitario:N2}", true); Celda(t, $"{x.Subtotal:N2}", true);
                        }
                    });
                }

                if (r.Pagos.Count > 0)
                {
                    col.Item().Text("Pagos registrados").Bold();
                    col.Item().Table(t =>
                    {
                        t.ColumnsDefinition(c => { c.RelativeColumn(2); c.RelativeColumn(2); c.RelativeColumn(3); c.RelativeColumn(2); c.RelativeColumn(2); c.RelativeColumn(2); });
                        Cabecera(t, "Comprobante", "Fecha", "Concepto", "Método", "Estado", "Monto");
                        foreach (var x in r.Pagos)
                        {
                            Celda(t, x.NroComprobante); Celda(t, x.Fecha.ToString("dd/MM/yyyy")); Celda(t, x.Concepto);
                            Celda(t, x.MetodoPago); Celda(t, x.Estado); Celda(t, $"{x.Monto:N2}", true);
                        }
                    });
                }
                col.Item().Element(c => Totales(c, r.Cuenta));
                if (r.Cuenta.Saldo <= 0)
                    col.Item().AlignCenter().Text("CUENTA CANCELADA EN SU TOTALIDAD · ¡Gracias por su visita!").Bold().FontColor("#059669");
            });
            p.Footer().Element(Pie);
        })).GeneratePdf();
    }

    // ───────────── (3) Reporte administrativo de ingresos ─────────────
    public byte[] ReporteIngresos(DateOnly desde, DateOnly hasta, ResumenReporteDto resumen,
        List<SerieDto> porMetodo, List<SerieDto> porTipo, List<PagoDto> pagos)
    {
        return Document.Create(doc => doc.Page(p =>
        {
            Pagina(p);
            p.Header().Element(c => Encabezado(c, "Reporte de Ingresos", $"{desde:dd/MM/yyyy} – {hasta:dd/MM/yyyy}"));
            p.Content().PaddingVertical(16).Column(col =>
            {
                col.Spacing(14);
                col.Item().Row(row =>
                {
                    Kpi(row.RelativeItem(), "Ingresos cobrados", $"Bs {resumen.Ingresos:N2}");
                    row.ConstantItem(8);
                    Kpi(row.RelativeItem(), "Reservas", resumen.Reservas.ToString());
                    row.ConstantItem(8);
                    Kpi(row.RelativeItem(), "Noches vendidas", resumen.Noches.ToString());
                    row.ConstantItem(8);
                    Kpi(row.RelativeItem(), "Ocupación", $"{resumen.OcupacionPct:N1}%");
                });
                col.Item().Row(row =>
                {
                    row.RelativeItem().Column(c =>
                    {
                        c.Item().Text("Cobros por método de pago").Bold();
                        c.Item().Table(t =>
                        {
                            t.ColumnsDefinition(x => { x.RelativeColumn(3); x.RelativeColumn(2); });
                            Cabecera(t, "Método", "Total (Bs)");
                            foreach (var s in porMetodo) { Celda(t, s.Etiqueta); Celda(t, $"{s.Valor:N2}", true); }
                        });
                    });
                    row.ConstantItem(16);
                    row.RelativeItem().Column(c =>
                    {
                        c.Item().Text("Hospedaje por tipo de habitación").Bold();
                        c.Item().Table(t =>
                        {
                            t.ColumnsDefinition(x => { x.RelativeColumn(3); x.RelativeColumn(2); });
                            Cabecera(t, "Tipo", "Total (Bs)");
                            foreach (var s in porTipo) { Celda(t, s.Etiqueta); Celda(t, $"{s.Valor:N2}", true); }
                        });
                    });
                });
                col.Item().Text("Detalle de pagos").Bold();
                col.Item().Table(t =>
                {
                    t.ColumnsDefinition(c => { c.RelativeColumn(2); c.RelativeColumn(2); c.RelativeColumn(4); c.RelativeColumn(2); c.RelativeColumn(2); });
                    Cabecera(t, "Comprobante", "Fecha", "Huésped", "Método", "Monto");
                    foreach (var x in pagos)
                    {
                        Celda(t, x.NroComprobante); Celda(t, x.Fecha.ToString("dd/MM/yyyy")); Celda(t, x.Huesped ?? "-");
                        Celda(t, x.MetodoPago); Celda(t, $"{x.Monto:N2}", true);
                    }
                });
            });
            p.Footer().Element(Pie);
        })).GeneratePdf();
    }

    // ───────────── Bloques reutilizables ─────────────
    private static void Pagina(PageDescriptor p)
    {
        p.Size(PageSizes.Letter);
        p.Margin(36);
        p.DefaultTextStyle(t => t.FontSize(10).FontColor("#111827"));
    }

    private static void Encabezado(IContainer c, string titulo, string subtitulo) => c.Column(col =>
    {
        col.Item().Row(row =>
        {
            row.RelativeItem().Column(x =>
            {
                x.Item().Text(Hotel).FontSize(20).Bold().FontColor(Marca);
                x.Item().Text(Direccion).FontSize(8).FontColor(Tenue);
            });
            row.RelativeItem().AlignRight().Column(x =>
            {
                x.Item().AlignRight().Text(titulo).FontSize(14).Bold();
                x.Item().AlignRight().Text(subtitulo).FontColor(Tenue);
                x.Item().AlignRight().Text($"Emitido: {DateTime.Now:dd/MM/yyyy HH:mm}").FontSize(8).FontColor(Tenue);
            });
        });
        col.Item().PaddingTop(8).LineHorizontal(2).LineColor(Marca);
    });

    private static void Pie(IContainer c) => c.AlignCenter().Text(t =>
    {
        t.DefaultTextStyle(s => s.FontSize(8).FontColor(Tenue));
        t.Span("HotelCore · Sistema de Gestión Hotelera · Página ");
        t.CurrentPageNumber();
        t.Span(" de ");
        t.TotalPages();
    });

    private static void TablaHabitaciones(IContainer c, ReservaDto r) => c.Table(t =>
    {
        t.ColumnsDefinition(x => { x.RelativeColumn(2); x.RelativeColumn(3); x.RelativeColumn(1); x.RelativeColumn(2); x.RelativeColumn(2); });
        Cabecera(t, "Habitación", "Tipo", "Noches", "Tarifa/noche", "Subtotal");
        foreach (var h in r.Habitaciones)
        {
            Celda(t, $"N° {h.NroHabitacion} (Piso {h.Piso})"); Celda(t, h.Tipo); Celda(t, r.Noches.ToString(), true);
            Celda(t, $"{h.TarifaAcordada:N2}", true); Celda(t, $"{h.TarifaAcordada * r.Noches:N2}", true);
        }
    });

    private static void Totales(IContainer c, CuentaDto k) => c.AlignRight().Width(240).Column(col =>
    {
        Linea(col, "Hospedaje", k.Hospedaje);
        Linea(col, "Consumos", k.Consumos);
        Linea(col, "TOTAL", k.Total, true);
        Linea(col, "Pagado", k.Pagado);
        col.Item().Background(k.Saldo > 0 ? "#FEF3C7" : "#D1FAE5").Padding(6).Row(r =>
        {
            r.RelativeItem().Text("SALDO").Bold();
            r.RelativeItem().AlignRight().Text($"Bs {k.Saldo:N2}").Bold();
        });
    });

    private static void Linea(ColumnDescriptor col, string etiqueta, decimal valor, bool negrita = false) =>
        col.Item().PaddingHorizontal(6).PaddingVertical(3).Row(r =>
        {
            var a = r.RelativeItem().Text(etiqueta);
            var b = r.RelativeItem().AlignRight().Text($"Bs {valor:N2}");
            if (negrita) { a.Bold(); b.Bold(); }
        });

    private static void Kpi(IContainer c, string etiqueta, string valor) =>
        c.Background("#F3F4F6").Padding(10).Column(x =>
        {
            x.Item().Text(etiqueta).FontSize(8).FontColor(Tenue);
            x.Item().Text(valor).FontSize(14).Bold();
        });

    private static void Cabecera(TableDescriptor t, params string[] titulos) => t.Header(h =>
    {
        foreach (var x in titulos)
            h.Cell().Background(Marca).Padding(5).Text(x).FontColor(Colors.White).Bold().FontSize(9);
    });

    private static void Celda(TableDescriptor t, string texto, bool derecha = false)
    {
        var c = t.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten3).Padding(5);
        if (derecha) c.AlignRight().Text(texto).FontSize(9);
        else c.Text(texto).FontSize(9);
    }
}
