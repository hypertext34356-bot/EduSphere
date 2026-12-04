using EduSphere.Core.Geometry;

namespace EduSphere.Core.Simulation;

/// <summary>Exact projectile motion without air resistance.</summary>
public sealed class Projectile
{
    public Projectile(double speed, double angleDegrees, double height = 0, double gravity = 9.81)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(speed);
        ArgumentOutOfRangeException.ThrowIfNegative(height);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(gravity);

        double angle = angleDegrees * Math.PI / 180;
        Start = new Vector2D(0, height);
        Velocity = new Vector2D(speed * Math.Cos(angle), speed * Math.Sin(angle));
        Gravity = gravity;
    }

    public Vector2D Start { get; }
    public Vector2D Velocity { get; }
    public double Gravity { get; }

    public double FlightTime =>
        (Velocity.Y + Math.Sqrt(Velocity.Y * Velocity.Y + 2 * Gravity * Start.Y)) / Gravity;

    public double Range => Velocity.X * FlightTime;

    public double MaxHeight =>
        Start.Y + Math.Pow(Math.Max(0, Velocity.Y), 2) / (2 * Gravity);

    public Vector2D PositionAt(double time) =>
        Start + Velocity * time + new Vector2D(0, -Gravity * time * time / 2);
}

public readonly record struct ParticleState(double Time, Vector2D Position, Vector2D Velocity);

/// <summary>Step-by-step motion under gravity and air drag (RK4).</summary>
public sealed class ParticleSimulator
{
    private readonly double _mass;
    private readonly double _gravity;
    private readonly double _drag;

    public ParticleSimulator(double mass, double gravity = 9.81, double drag = 0)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(mass);
        ArgumentOutOfRangeException.ThrowIfNegative(gravity);
        ArgumentOutOfRangeException.ThrowIfNegative(drag);

        _mass = mass;
        _gravity = gravity;
        _drag = drag;
    }

    public ParticleState Step(ParticleState state, double dt)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(dt);

        var v1 = state.Velocity;
        var a1 = Acceleration(v1);
        var v2 = v1 + a1 * (dt / 2);
        var a2 = Acceleration(v2);
        var v3 = v1 + a2 * (dt / 2);
        var a3 = Acceleration(v3);
        var v4 = v1 + a3 * dt;
        var a4 = Acceleration(v4);

        return new ParticleState(
            state.Time + dt,
            state.Position + (v1 + v2 * 2 + v3 * 2 + v4) * (dt / 6),
            v1 + (a1 + a2 * 2 + a3 * 2 + a4) * (dt / 6));
    }

    /// <summary>The path until the particle reaches Y = 0.</summary>
    public IReadOnlyList<ParticleState> RunUntilGround(
        ParticleState start, double dt = 0.001, double maxTime = 120)
    {
        var path = new List<ParticleState> { start };
        var current = start;

        while (current.Time - start.Time < maxTime)
        {
            var next = Step(current, dt);

            if (next.Position.Y < 0)
            {
                double f = current.Position.Y / (current.Position.Y - next.Position.Y);

                path.Add(new ParticleState(
                    current.Time + dt * f,
                    current.Position + (next.Position - current.Position) * f,
                    current.Velocity + (next.Velocity - current.Velocity) * f));
                return path;
            }

            path.Add(next);
            current = next;
        }

        return path;
    }

    private Vector2D Acceleration(Vector2D velocity) =>
        new Vector2D(0, -_gravity) - velocity * (_drag * velocity.Length / _mass);
}

public static class InclinedPlane
{
    /// <summary>Acceleration down the slope of a block released from rest.</summary>
    public static double Acceleration(
        double angleDegrees, double staticFriction, double kineticFriction,
        double gravity = 9.81)
    {
        if (angleDegrees < 0 || angleDegrees > 90)
            throw new ArgumentOutOfRangeException(nameof(angleDegrees));
        if (kineticFriction < 0 || kineticFriction > staticFriction)
            throw new ArgumentOutOfRangeException(nameof(kineticFriction));

        double angle = angleDegrees * Math.PI / 180;

        if (Math.Sin(angle) <= staticFriction * Math.Cos(angle))
            return 0;

        return gravity * (Math.Sin(angle) - kineticFriction * Math.Cos(angle));
    }
}

public static class Collision
{
    /// <summary>
    /// Velocities after a head-on collision. Restitution 1 is elastic;
    /// 0 means the bodies move together.
    /// </summary>
    public static (double First, double Second) Resolve(
        double m1, double v1, double m2, double v2, double restitution = 1)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(m1);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(m2);
        if (restitution < 0 || restitution > 1)
            throw new ArgumentOutOfRangeException(nameof(restitution));

        double momentum = m1 * v1 + m2 * v2;
        double total = m1 + m2;

        return (
            (momentum + m2 * restitution * (v2 - v1)) / total,
            (momentum + m1 * restitution * (v1 - v2)) / total);
    }
}