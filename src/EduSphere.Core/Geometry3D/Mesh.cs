namespace EduSphere.Core.Geometry3D;

/// <summary>Corner indices, counter-clockwise when seen from outside.</summary>
public readonly record struct Triangle(int A, int B, int C);

public sealed class Mesh(IEnumerable<Vector3D> vertices, IEnumerable<Triangle> triangles)
{
    private readonly Vector3D[] _vertices = vertices.ToArray();
    private readonly Triangle[] _triangles = triangles.ToArray();

    public IReadOnlyList<Vector3D> Vertices => Array.AsReadOnly(_vertices);
    public IReadOnlyList<Triangle> Triangles => Array.AsReadOnly(_triangles);

    public double SurfaceArea => _triangles.Sum(t =>
        (_vertices[t.B] - _vertices[t.A]).Cross(_vertices[t.C] - _vertices[t.A]).Length / 2);

    /// <summary>Valid for closed meshes.</summary>
    public double Volume => _triangles.Sum(t =>
        _vertices[t.A].Dot(_vertices[t.B].Cross(_vertices[t.C])) / 6);

    /// <summary>True when every edge is shared by two matching triangles.</summary>
    public bool IsClosed()
    {
        var edges = new HashSet<(int From, int To)>();

        foreach (var t in _triangles)
        {
            if (!edges.Add((t.A, t.B)) || !edges.Add((t.B, t.C)) || !edges.Add((t.C, t.A)))
                return false;
        }

        return edges.All(e => edges.Contains((e.To, e.From)));
    }
}