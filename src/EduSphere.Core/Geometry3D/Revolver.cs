namespace EduSphere.Core.Geometry3D;

/// <summary>Spins a bottom-to-top outline around the Y axis.</summary>
internal static class Revolver
{
    public static Mesh Build((double Radius, double Y)[] profile, int segments)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(segments, 8);

        var vertices = new List<Vector3D>();
        var rings = new List<int[]>();

        foreach (var (radius, y) in profile)
        {
            int first = vertices.Count;
            int count = radius == 0 ? 1 : segments;

            for (int i = 0; i < count; i++)
            {
                double angle = 2 * Math.PI * i / segments;
                vertices.Add(new Vector3D(
                    radius * Math.Cos(angle), y, -radius * Math.Sin(angle)));
            }

            rings.Add(Enumerable.Range(0, segments)
                .Select(i => first + i % count)
                .ToArray());
        }

        var triangles = new List<Triangle>();

        for (int r = 0; r < rings.Count - 1; r++)
        {
            var low = rings[r];
            var high = rings[r + 1];

            for (int i = 0; i < segments; i++)
            {
                int next = (i + 1) % segments;

                if (low[i] != low[next])
                    triangles.Add(new Triangle(low[i], low[next], high[next]));

                if (high[i] != high[next])
                    triangles.Add(new Triangle(low[i], high[next], high[i]));
            }
        }

        return new Mesh(vertices, triangles);
    }
}