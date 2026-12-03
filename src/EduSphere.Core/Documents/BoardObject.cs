using EduSphere.Core.Geometry;

namespace EduSphere.Core.Documents;

/// <summary>Base class for everything placed on the board.</summary>
public abstract class BoardObject
{
    protected BoardObject(Guid? id) => Id = id ?? Guid.NewGuid();

    public Guid Id { get; }
    public Transform2D Transform { get; set; } = Transform2D.Identity;

    /// <summary>Bounds before the transform is applied.</summary>
    public abstract BoundingBox2D LocalBounds { get; }

    /// <summary>Enclosing box on the board.</summary>
    public BoundingBox2D Bounds => Transform.Apply(LocalBounds);
}