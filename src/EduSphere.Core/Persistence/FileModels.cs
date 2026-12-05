using System.Text.Json.Serialization;

namespace EduSphere.Core.Persistence;

// The on-disk shape, kept separate from the in-memory classes.
internal sealed record FileDto(int Version, string Title, List<PageDto> Pages);

internal sealed record PageDto(Guid Id, string Name, List<LayerDto> Layers);

internal sealed record LayerDto(Guid Id, string Name, bool IsVisible, List<ObjectDto> Objects);

[JsonPolymorphic(TypeDiscriminatorPropertyName = "type")]
[JsonDerivedType(typeof(StrokeDto), "stroke")]
[JsonDerivedType(typeof(LineDto), "line")]
[JsonDerivedType(typeof(CircleDto), "circle")]
[JsonDerivedType(typeof(PolygonDto), "polygon")]
[JsonDerivedType(typeof(TextDto), "text")]
[JsonDerivedType(typeof(GraphDto), "graph")]
internal abstract record ObjectDto(Guid Id, double[] Transform)
{
    public string? Colour { get; init; }
    public double? Thickness { get; init; }
}

internal sealed record StrokeDto(Guid Id, double[] Transform, double Width, double[] Points)
    : ObjectDto(Id, Transform);

internal sealed record LineDto(Guid Id, double[] Transform, double[] Points)
    : ObjectDto(Id, Transform);

internal sealed record CircleDto(Guid Id, double[] Transform, double X, double Y, double Radius)
    : ObjectDto(Id, Transform);

internal sealed record PolygonDto(Guid Id, double[] Transform, double[] Points)
    : ObjectDto(Id, Transform);

internal sealed record TextDto(
    Guid Id, double[] Transform, string Text,
    double X, double Y, double Width, double Height)
    : ObjectDto(Id, Transform);


internal sealed record GraphDto(
    Guid Id, double[] Transform, string Expression,
    double X, double Y, double Unit, double Range)
    : ObjectDto(Id, Transform);