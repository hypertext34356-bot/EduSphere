using EduSphere.Core.Mathematics;
using System.Text.Json;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;

namespace EduSphere.Core.Persistence;

public static partial class LessonSerializer
{
    public const int CurrentVersion = 1;

    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true
    };

    public static string Serialize(LessonDocument document)
    {
        var file = new FileDto(
            CurrentVersion,
            document.Title,
            document.Pages.Select(p => new PageDto(
                p.Id,
                p.Name,
                p.Layers.Select(l => new LayerDto(
                    l.Id,
                    l.Name,
                    l.IsVisible,
                    l.Objects.Select(ToDto).ToList())).ToList())).ToList());

        return JsonSerializer.Serialize(file, Options);
    }

    public static LessonDocument Deserialize(string json)
    {
        try
        {
            var file = Required(JsonSerializer.Deserialize<FileDto>(json, Options));

            if (file.Version != CurrentVersion)
                throw new InvalidDataException($"Unsupported file version: {file.Version}.");

            var document = new LessonDocument(file.Title);
            document.RestorePages(file.Pages.Select(p => FromDto(Required(p))).ToList());
            return document;
        }
        catch (Exception ex) when (ex is JsonException or ArgumentException
            or InvalidOperationException or NotSupportedException or FormatException)
        {
            throw new InvalidDataException("The lesson file is damaged or invalid.", ex);
        }
    }

    /// <summary>Writes a temporary file first, then replaces the original.</summary>
    public static void Save(LessonDocument document, string path)
    {
        string json = Serialize(document);
        string target = Path.GetFullPath(path);
        string temporary = target + ".tmp";

        File.WriteAllText(temporary, json);
        File.Move(temporary, target, overwrite: true);
    }

    public static LessonDocument Load(string path) => Deserialize(File.ReadAllText(path));

    private static Page FromDto(PageDto dto)
    {
        var page = new Page(dto.Name, dto.Id);
        page.RestoreLayers(dto.Layers.Select(l => FromDto(Required(l))).ToList());
        return page;
    }

    private static Layer FromDto(LayerDto dto)
    {
        var layer = new Layer(dto.Name, dto.Id) { IsVisible = dto.IsVisible };

        foreach (var item in dto.Objects)
            layer.Add(FromDto(Required(item)));

        return layer;
    }

    private static ObjectDto ToDto(BoardObject item)
    {
        var t = item.Transform;
        double[] m = [t.M11, t.M12, t.M21, t.M22, t.OffsetX, t.OffsetY];

        ObjectDto dto = item switch
        {
            StrokeObject s => new StrokeDto(s.Id, m, s.Width, Flatten(s.Points)),
            LineObject l => new LineDto(l.Id, m, Flatten([l.Line.Start, l.Line.End])),
            CircleObject c => new CircleDto(
                c.Id, m, c.Circle.Center.X, c.Circle.Center.Y, c.Circle.Radius),
            PolygonObject p => new PolygonDto(p.Id, m, Flatten(p.Polygon.Vertices)),
            TextObject x => new TextDto(
                x.Id, m, x.Text, x.Position.X, x.Position.Y, x.Size.X, x.Size.Y),
            GraphObject g => new GraphDto(
                g.Id, m, g.Expression.Text, g.Origin.X, g.Origin.Y, g.Unit, g.Range),
            _ => throw new NotSupportedException($"Cannot save {item.GetType().Name}.")
        };
        return dto with { Colour = item.Colour, Thickness = item.Thickness };
    }

    private static BoardObject FromDto(ObjectDto dto)
    {
        BoardObject item = dto switch
        {
            StrokeDto s => new StrokeObject(ToPoints(s.Points), s.Width, s.Id),
            LineDto l => ToLine(l),
            CircleDto c => new CircleObject(
                new Circle2D(new Vector2D(c.X, c.Y), c.Radius), c.Id),
            PolygonDto p => new PolygonObject(new Polygon2D(ToPoints(p.Points)), p.Id),
            TextDto x => new TextObject(
                x.Text, new Vector2D(x.X, x.Y), new Vector2D(x.Width, x.Height), x.Id),
            GraphDto g => new GraphObject(
                MathExpression.Parse(g.Expression),
                new Vector2D(g.X, g.Y), g.Unit, g.Range, g.Id),
            _ => throw new NotSupportedException("Unknown object type.")
        };

        item.Colour = dto.Colour;               // validated: only #rrggbb or null
        if (dto is not StrokeDto && dto.Thickness is { } thickness)
        item.Thickness = thickness;         // strokes keep using "width"

        var m = dto.Transform;
        if (m.Length != 6)
            throw new InvalidDataException("A transform needs 6 numbers.");

        item.Transform = new Transform2D(m[0], m[1], m[2], m[3], m[4], m[5]);
        return item;
    }

    private static LineObject ToLine(LineDto dto)
    {
        var points = ToPoints(dto.Points);
        if (points.Length != 2)
            throw new InvalidDataException("A line needs 2 points.");

        return new LineObject(new LineSegment2D(points[0], points[1]), dto.Id);
    }

    private static double[] Flatten(IEnumerable<Vector2D> points) =>
        points.SelectMany(p => new[] { p.X, p.Y }).ToArray();

    private static Vector2D[] ToPoints(double[] values)
    {
        if (values.Length % 2 != 0)
            throw new InvalidDataException("Point data is incomplete.");

        return Enumerable.Range(0, values.Length / 2)
            .Select(i => new Vector2D(values[2 * i], values[2 * i + 1]))
            .ToArray();
    }

    private static T Required<T>(T? value) where T : class =>
        value ?? throw new InvalidDataException("The lesson file has a missing entry.");
}