using EduSphere.Core.Geometry;
using EduSphere.Core.Simulation;
using Xunit;

namespace EduSphere.Core.Tests;

public class MechanicsTests
{
    private static ParticleState Launch(Projectile p) => new(0, p.Start, p.Velocity);

    [Fact]
    public void RangeAtFortyFiveDegrees() =>
        Assert.Equal(400 / 9.81, new Projectile(20, 45).Range, 9);

    [Fact]
    public void FlightTimeAndMaxHeight()
    {
        var p = new Projectile(20, 30);

        Assert.Equal(20 / 9.81, p.FlightTime, 9);
        Assert.Equal(100 / 19.62, p.MaxHeight, 9);
    }

    [Fact]
    public void HorizontalLaunchFromHeight()
    {
        var p = new Projectile(10, 0, 19.62);

        Assert.Equal(2, p.FlightTime, 9);
        Assert.Equal(20, p.Range, 9);
    }

    [Fact]
    public void SimulationMatchesExactMotion()
    {
        var p = new Projectile(20, 60);
        var simulator = new ParticleSimulator(1);
        var state = Launch(p);

        for (int i = 0; i < 100; i++)
            state = simulator.Step(state, 0.01);

        Assert.Equal(p.PositionAt(1).X, state.Position.X, 9);
        Assert.Equal(p.PositionAt(1).Y, state.Position.Y, 9);
    }

    [Fact]
    public void SimulationStopsAtGround()
    {
        var p = new Projectile(20, 45);

        var end = new ParticleSimulator(1).RunUntilGround(Launch(p))[^1];

        Assert.Equal(0, end.Position.Y, 9);
        Assert.InRange(end.Position.X, p.Range - 0.01, p.Range + 0.01);
    }

    [Fact]
    public void AirDragShortensRange()
    {
        var p = new Projectile(20, 45);

        var end = new ParticleSimulator(1, drag: 0.02).RunUntilGround(Launch(p))[^1];

        Assert.True(end.Position.X < p.Range);
    }

    [Fact]
    public void BlockStaysOnGentleSlope() =>
        Assert.Equal(0, InclinedPlane.Acceleration(20, 0.5, 0.4), 9);

    [Fact]
    public void BlockSlidesOnSteepSlope() =>
        Assert.Equal(9.81 * Math.Sin(Math.PI / 4) * 0.8,
            InclinedPlane.Acceleration(45, 0.3, 0.2), 9);

    [Fact]
    public void EqualMassesSwapVelocities()
    {
        var (first, second) = Collision.Resolve(1, 5, 1, 0);

        Assert.Equal(0, first, 9);
        Assert.Equal(5, second, 9);
    }

    [Fact]
    public void InelasticBodiesMoveTogether()
    {
        var (first, second) = Collision.Resolve(2, 3, 1, 0, 0);

        Assert.Equal(2, first, 9);
        Assert.Equal(2, second, 9);
    }

    [Fact]
    public void MomentumIsConserved()
    {
        var (first, second) = Collision.Resolve(3, 4, 5, -2, 0.5);

        Assert.Equal(3 * 4 + 5 * -2, 3 * first + 5 * second, 9);
    }

    [Fact]
    public void ZeroMassIsRejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(
            () => { _ = new ParticleSimulator(0); });
}