namespace EduSphere.Core.Geometry3D;

public sealed class SliceResult(
    Mesh below, Mesh above, IReadOnlyList<Vector3D> section, Vector3D normal)
{
    public Mesh Below { get; } = below;
    public Mesh Above { get; } = above;

    /// <summary>The cross-section outline, in order.</summary>
    public IReadOnlyList<Vector3D> Section { get; } = section;

    public double SectionArea
    {
        get
        {
            var sum = Vector3D.Zero;

            for (int i = 0; i < Section.Count; i++)
            {
                var a = Section[i] - Section[0];
                var b = Section[(i + 1) % Section.Count] - Section[0];
                sum += a.Cross(b);
            }

            return Math.Abs(sum.Dot(normal)) / 2;
        }
    }

    public double SectionPerimeter => Enumerable.Range(0, Section.Count)
        .Sum(i => (Section[(i + 1) % Section.Count] - Section[i]).Length);

    /// <summary>Moves the halves apart by the given gap.</summary>
    public (Mesh Below, Mesh Above) Explode(double gap)
    {
        var offset = normal * (gap / 2);

        return (Move(Below, offset * -1), Move(Above, offset));
    }

    private static Mesh Move(Mesh mesh, Vector3D offset) =>
        new(mesh.Vertices.Select(v => v + offset), mesh.Triangles);
}