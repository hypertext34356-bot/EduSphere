namespace EduSphere.Core.Geometry3D;

public static class MeshSlicer
{
    /// <summary>
    /// Cuts a closed convex mesh. Returns null if the plane
    /// misses the mesh or only touches it.
    /// </summary>
    public static SliceResult? Cut(Mesh mesh, Plane3D plane)
    {
        ArgumentNullException.ThrowIfNull(mesh);

        double epsilon = 1e-9 * Math.Max(1, mesh.Vertices.Max(v => v.Length));

        var distances = mesh.Vertices
            .Select(plane.SignedDistance)
            .Select(d => Math.Abs(d) <= epsilon ? 0 : d)
            .ToArray();

        if (!distances.Any(d => d < 0) || !distances.Any(d => d > 0))
            return null;

        var below = BuildHalf(mesh, distances, plane.Normal);
        var above = BuildHalf(
            mesh, distances.Select(d => -d).ToArray(), plane.Normal * -1);

        return new SliceResult(below.Half, above.Half, below.Section, plane.Normal);
    }

    /// <summary>Keeps the part where distance is zero or less, then caps it.</summary>
    private static (Mesh Half, Vector3D[] Section) BuildHalf(
        Mesh mesh, double[] distances, Vector3D outward)
    {
        var vertices = new List<Vector3D>();
        var triangles = new List<Triangle>();
        var originals = new Dictionary<int, int>();
        var cuts = new Dictionary<(int, int), int>();
        var ring = new HashSet<int>();

        foreach (var t in mesh.Triangles)
        {
            int[] corners = [t.A, t.B, t.C];
            var polygon = new List<int>();

            for (int i = 0; i < 3; i++)
            {
                int a = corners[i];
                int b = corners[(i + 1) % 3];

                if (distances[a] <= 0)
                    polygon.Add(Original(a));

                if (distances[a] * distances[b] < 0)
                    polygon.Add(Crossing(Math.Min(a, b), Math.Max(a, b)));
            }

            for (int i = 1; i < polygon.Count - 1; i++)
                triangles.Add(new Triangle(polygon[0], polygon[i], polygon[i + 1]));
        }

        var middle = ring.Aggregate(Vector3D.Zero, (sum, i) => sum + vertices[i])
            * (1.0 / ring.Count);

        var helper = Math.Abs(outward.X) < 0.9
            ? new Vector3D(1, 0, 0)
            : new Vector3D(0, 1, 0);
        var u = helper.Cross(outward).Normalized();
        var v = outward.Cross(u);

        var ordered = ring
            .OrderBy(i => Math.Atan2(
                (vertices[i] - middle).Dot(v), (vertices[i] - middle).Dot(u)))
            .ToArray();

        int center = vertices.Count;
        vertices.Add(middle);

        for (int i = 0; i < ordered.Length; i++)
            triangles.Add(new Triangle(center, ordered[i], ordered[(i + 1) % ordered.Length]));

        var section = ordered.Select(i => vertices[i]).ToArray();

        return (new Mesh(vertices, triangles), section);

        int Original(int source)
        {
            if (!originals.TryGetValue(source, out int index))
            {
                index = vertices.Count;
                vertices.Add(mesh.Vertices[source]);
                originals[source] = index;

                if (distances[source] == 0)
                    ring.Add(index);
            }

            return index;
        }

        int Crossing(int a, int b)
        {
            if (!cuts.TryGetValue((a, b), out int index))
            {
                double f = distances[a] / (distances[a] - distances[b]);
                index = vertices.Count;
                vertices.Add(mesh.Vertices[a] + (mesh.Vertices[b] - mesh.Vertices[a]) * f);
                cuts[(a, b)] = index;
                ring.Add(index);
            }

            return index;
        }
    }
}