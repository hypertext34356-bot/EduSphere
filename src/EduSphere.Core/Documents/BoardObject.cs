using EduSphere.Core.Geometry;

namespace EduSphere.Core.Documents;

/// <summary>Base class for everything placed on the board.</summary>
public abstract class BoardObject
{
    public const double MinThickness = 0.5;
    public const double MaxThickness = 48;

    private string? _colour;
    private double _thickness = 3;

    protected BoardObject(Guid? id) => Id = id ?? Guid.NewGuid();

    public Guid Id { get; }
    public Transform2D Transform { get; set; } = Transform2D.Identity;

    /// <summary>"#rrggbb", or null to follow the board's ink colour.</summary>
    public string? Colour
    {
        get => _colour;
        set => _colour = InkColour.Validate(value);
    }

    /// <summary>Line width for strokes, lines, circles and polygons.</summary>
    public double Thickness
    {
        get => _thickness;
        set
        {
            if (!double.IsFinite(value) || value < MinThickness || value > MaxThickness)
                throw new ArgumentOutOfRangeException(
                    nameof(value),
                    $"Thickness must be between {MinThickness} and {MaxThickness}.");

            _thickness = value;
        }
    }

    /// <summary>Bounds before the transform is applied.</summary>
    public abstract BoundingBox2D LocalBounds { get; }

    /// <summary>Enclosing box on the board.</summary>
    public BoundingBox2D Bounds => Transform.Apply(LocalBounds);
}