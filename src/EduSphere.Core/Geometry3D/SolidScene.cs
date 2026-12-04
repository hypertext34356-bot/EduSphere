namespace EduSphere.Core.Geometry3D;

public sealed record MeshData(double[] Vertices, int[] Triangles, bool[] Cap);

public sealed record SolidView(
    double Volume, double SurfaceArea, double? SectionArea,
    double[] Normal, MeshData[] Meshes);

/// <summary>Prepares a solid, optionally cut, for the screen to draw.</summary>
public static class SolidScene
{
    /// <param name="position">Where to cut, from 0 to 1 across the solid.</param>
    /// <param name="tilt">Plane tilt in degrees; 0 is horizontal.</param>
    public static SolidView Build(
        string kind, double a, double b, double c,
        bool cut, double position, double tilt, double gap)
    {
        Check(position, 0, 1, nameof(position));
        Check(tilt, 0, 90, nameof(tilt));
        Check(gap, 0, 100, nameof(gap));

        Solid solid = kind switch
        {
            "box" => new BoxSolid(Size(a), Size(b), Size(c)),
            "cylinder" => new CylinderSolid(Size(a), Size(b)),
            "cone" => new ConeSolid(Size(a), Size(b)),
            "sphere" => new SphereSolid(Size(a)),
            _ => throw new ArgumentException($"Unknown solid: {kind}")
        };

        var mesh = solid.ToMesh(48);
        double angle = tilt * Math.PI / 180;
        var normal = new Vector3D(Math.Sin(angle), Math.Cos(angle), 0);
        double[] direction = [normal.X, normal.Y, normal.Z];

        if (cut)
        {
            double min = mesh.Vertices.Min(v => v.Dot(normal));
            double max = mesh.Vertices.Max(v => v.Dot(normal));
            var plane = new Plane3D(normal * (min + (max - min) * position), normal);

            if (MeshSlicer.Cut(mesh, plane) is { } result)
            {
                var (below, above) = result.Explode(gap);

                return new SolidView(
                    solid.Volume, solid.SurfaceArea, result.SectionArea, direction,
                    [Data(below, result.Below, plane), Data(above, result.Above, plane)]);
            }
        }

        return new SolidView(
            solid.Volume, solid.SurfaceArea, null, direction, [Data(mesh, mesh, null)]);
    }

    /// <summary>Cap faces are found before the halves are moved apart.</summary>
    private static MeshData Data(Mesh shown, Mesh original, Plane3D? plane)
    {
        bool OnPlane(int i) =>
            plane is { } p && Math.Abs(p.SignedDistance(original.Vertices[i])) < 1e-6;

        return new MeshData(
            shown.Vertices.SelectMany(v => new[] { v.X, v.Y, v.Z }).ToArray(),
            shown.Triangles.SelectMany(t => new[] { t.A, t.B, t.C }).ToArray(),
            original.Triangles
                .Select(t => OnPlane(t.A) && OnPlane(t.B) && OnPlane(t.C))
                .ToArray());
    }

    private static double Size(double value)
    {
        Check(value, 0.1, 100, "size");
        return value;
    }

    private static void Check(double value, double min, double max, string name)
    {
        if (!(value >= min && value <= max))
            throw new ArgumentOutOfRangeException(name);
    }
}