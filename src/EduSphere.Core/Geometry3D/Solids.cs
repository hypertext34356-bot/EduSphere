namespace EduSphere.Core.Geometry3D;

/// <summary>A solid centred on the origin, with Y pointing up.</summary>
public abstract class Solid
{
    public abstract double Volume { get; }
    public abstract double SurfaceArea { get; }
    public abstract Mesh ToMesh(int segments = 64);

    protected static double Positive(double value, string name) =>
        double.IsFinite(value) && value > 0
            ? value
            : throw new ArgumentOutOfRangeException(name);
}

public sealed class BoxSolid(double width, double height, double depth) : Solid
{
    public double Width { get; } = Positive(width, nameof(width));
    public double Height { get; } = Positive(height, nameof(height));
    public double Depth { get; } = Positive(depth, nameof(depth));

    public override double Volume => Width * Height * Depth;

    public override double SurfaceArea =>
        2 * (Width * Height + Width * Depth + Height * Depth);

    public override Mesh ToMesh(int segments = 64)
    {
        var vertices = Enumerable.Range(0, 8).Select(i => new Vector3D(
            (i & 1) == 0 ? -Width / 2 : Width / 2,
            (i & 2) == 0 ? -Height / 2 : Height / 2,
            (i & 4) == 0 ? -Depth / 2 : Depth / 2));

        int[][] faces =
        [
            [4, 5, 7, 6], [0, 2, 3, 1], [1, 3, 7, 5],
            [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4]
        ];

        var triangles = faces.SelectMany(f => new[]
        {
            new Triangle(f[0], f[1], f[2]),
            new Triangle(f[0], f[2], f[3])
        });

        return new Mesh(vertices, triangles);
    }
}

public sealed class CylinderSolid(double radius, double height) : Solid
{
    public double Radius { get; } = Positive(radius, nameof(radius));
    public double Height { get; } = Positive(height, nameof(height));

    public override double Volume => Math.PI * Radius * Radius * Height;
    public override double SurfaceArea => 2 * Math.PI * Radius * (Radius + Height);

    public override Mesh ToMesh(int segments = 64) => Revolver.Build(
    [
        (0, -Height / 2), (Radius, -Height / 2),
        (Radius, Height / 2), (0, Height / 2)
    ], segments);
}

public sealed class ConeSolid(double radius, double height) : Solid
{
    public double Radius { get; } = Positive(radius, nameof(radius));
    public double Height { get; } = Positive(height, nameof(height));

    public override double Volume => Math.PI * Radius * Radius * Height / 3;

    public override double SurfaceArea =>
        Math.PI * Radius * (Radius + Math.Sqrt(Radius * Radius + Height * Height));

    public override Mesh ToMesh(int segments = 64) => Revolver.Build(
        [(0, -Height / 2), (Radius, -Height / 2), (0, Height / 2)], segments);
}

public sealed class SphereSolid(double radius) : Solid
{
    public double Radius { get; } = Positive(radius, nameof(radius));

    public override double Volume => 4.0 / 3 * Math.PI * Math.Pow(Radius, 3);
    public override double SurfaceArea => 4 * Math.PI * Radius * Radius;

    public override Mesh ToMesh(int segments = 64)
    {
        int stacks = Math.Max(segments / 2, 4);

        var profile = Enumerable.Range(0, stacks + 1).Select(i =>
        {
            double angle = -Math.PI / 2 + Math.PI * i / stacks;
            double ring = i == 0 || i == stacks ? 0 : Radius * Math.Cos(angle);
            return (ring, Radius * Math.Sin(angle));
        }).ToArray();

        return Revolver.Build(profile, segments);
    }
}