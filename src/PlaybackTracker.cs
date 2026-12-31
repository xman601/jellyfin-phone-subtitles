using System.Collections.Concurrent;
using System.Diagnostics;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;
using Microsoft.Extensions.Hosting;

namespace Jellyfin.Plugin.PhoneSubtitles;

/// <summary>
/// Players only report their position every few seconds. This remembers the last report for each session,
/// estimates the position in between, and wakes waiting phones on play, pause, seek and stop.
/// </summary>
public sealed class PlaybackTracker(ISessionManager sessions) : IHostedService
{
    // A report further than this from the estimate is treated as a seek.
    private static readonly long JumpTicks = TimeSpan.FromMilliseconds(250).Ticks;

    private readonly ConcurrentDictionary<string, Anchor> _anchors = new();
    private readonly object _lock = new();
    private TaskCompletionSource _changed = NewSignal();
    private long _version = DateTime.UtcNow.Ticks / TimeSpan.TicksPerMillisecond;

    private sealed record Anchor(Guid ItemId, string? MediaSourceId, long Ticks, long Stamp, bool Paused)
    {
        public long Now() => Paused ? Ticks : Ticks + Stopwatch.GetElapsedTime(Stamp).Ticks;
    }

    public long Version => Interlocked.Read(ref _version);

    public Task StartAsync(CancellationToken cancellationToken)
    {
        sessions.PlaybackStart += OnProgress;
        sessions.PlaybackProgress += OnProgress;
        sessions.PlaybackStopped += OnStopped;
        sessions.SessionEnded += OnSessionEnded;
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        sessions.PlaybackStart -= OnProgress;
        sessions.PlaybackProgress -= OnProgress;
        sessions.PlaybackStopped -= OnStopped;
        sessions.SessionEnded -= OnSessionEnded;
        Wake();
        return Task.CompletedTask;
    }

    /// <summary>Best estimate of where the session is right now.</summary>
    public (long Ticks, bool Paused) GetPosition(SessionInfo session)
    {
        var paused = session.PlayState?.IsPaused ?? false;
        if (_anchors.TryGetValue(session.Id, out var anchor) && anchor.ItemId == session.NowPlayingItem?.Id)
        {
            return (anchor.Now(), anchor.Paused);
        }

        // Playback began before the plugin loaded: use what the server last stored.
        var ticks = session.PlayState?.PositionTicks ?? 0;
        var since = DateTime.UtcNow - session.LastPlaybackCheckIn;
        return (paused || since < TimeSpan.Zero || since > TimeSpan.FromMinutes(1) ? ticks : ticks + since.Ticks, paused);
    }

    /// <summary>Makes every waiting phone ask again.</summary>
    public void Wake()
    {
        lock (_lock)
        {
            _version++;
            _changed.TrySetResult();
            _changed = NewSignal();
        }
    }

    /// <summary>How long since the player itself last reported. An app that was closed without saying so goes quiet.</summary>
    public TimeSpan GetQuietTime(SessionInfo session)
    {
        if (_anchors.TryGetValue(session.Id, out var anchor) && anchor.ItemId == session.NowPlayingItem?.Id)
        {
            return Stopwatch.GetElapsedTime(anchor.Stamp);
        }

        var since = DateTime.UtcNow - session.LastPlaybackCheckIn;
        return since > TimeSpan.Zero ? since : TimeSpan.Zero;
    }

    /// <summary>Returns when something changed since <paramref name="seen"/>, or after the timeout.</summary>
    public async Task WaitForChange(long seen, TimeSpan timeout, CancellationToken cancellationToken)
    {
        Task signal;
        lock (_lock)
        {
            if (seen != _version)
            {
                return;
            }

            signal = _changed.Task;
        }

        try
        {
            await signal.WaitAsync(timeout, cancellationToken).ConfigureAwait(false);
        }
        catch (TimeoutException)
        {
        }
        catch (OperationCanceledException)
        {
            // The phone went away. Normal, so don't let the server log it as an error.
        }
    }

    private static TaskCompletionSource NewSignal() => new(TaskCreationOptions.RunContinuationsAsynchronously);

    private void OnProgress(object? sender, PlaybackProgressEventArgs e)
    {
        // Automated events are the server's own guesses, not reports from the player.
        if (e.IsAutomated || e.Session is null || e.Item is null || e.PlaybackPositionTicks is not { } ticks)
        {
            return;
        }

        var next = new Anchor(e.Item.Id, e.MediaSourceId, ticks, Stopwatch.GetTimestamp(), e.IsPaused);
        _anchors.TryGetValue(e.Session.Id, out var previous);
        _anchors[e.Session.Id] = next;

        if (previous is null
            || previous.ItemId != next.ItemId
            || previous.MediaSourceId != next.MediaSourceId
            || previous.Paused != next.Paused
            || Math.Abs(previous.Now() - ticks) > JumpTicks)
        {
            Wake();
        }
    }

    private void OnStopped(object? sender, PlaybackStopEventArgs e) => Forget(e.Session?.Id);

    private void OnSessionEnded(object? sender, SessionEventArgs e) => Forget(e.SessionInfo?.Id);

    private void Forget(string? sessionId)
    {
        if (sessionId is not null)
        {
            _anchors.TryRemove(sessionId, out _);
        }

        Wake();
    }
}
