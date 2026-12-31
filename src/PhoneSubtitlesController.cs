using System.Net.Mime;
using System.Text.Json;
using MediaBrowser.Common.Net;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Session;
using MediaBrowser.Model.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.PhoneSubtitles;

public record Track(int Index, string Label, string? Language, bool Forced, bool Supported);

public record Playback(
    string Id, string Device, string Title, string? Detail, string MediaKey, long PositionMs, long? DurationMs, bool Paused, long QuietMs, IReadOnlyList<Track> Tracks);

/// <param name="Owner">The user this code follows, or null for the household code.</param>
public record State(long Version, string? Owner, IReadOnlyList<Playback> Playing);

/// <summary>Times in milliseconds.</summary>
public record Cue(long S, long E, string T);

/// <summary>
/// Guests have no Jellyfin account, so these endpoints are anonymous to Jellyfin and check a code instead.
/// A user's code only reveals that user's active playback and its subtitles. The household code covers everyone.
/// </summary>
[ApiController]
[AllowAnonymous]
[Route("PhoneSubs")]
[ApiExplorerSettings(IgnoreApi = true)]
public class PhoneSubtitlesController(
    ISessionManager sessions,
    ILibraryManager library,
    IMediaSourceManager mediaSources,
    CueLoader loader,
    INetworkManager network,
    IUserManager users,
    UserCodes codes,
    PlaybackTracker tracker,
    ILogger<PhoneSubtitlesController> logger) : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [HttpGet]
    public IActionResult Page() => Asset("phone.html", MediaTypeNames.Text.Html);

    [HttpGet("setup")]
    public IActionResult Setup() => Asset("setup.html", MediaTypeNames.Text.Html);

    [HttpGet("profile-link.js")]
    public IActionResult ProfileLinkScript() => Asset("profile-link.js", MediaTypeNames.Text.JavaScript);

    [HttpGet("awake.mp4")]
    public IActionResult Awake() => Asset("awake.mp4", "video/mp4");

    [HttpGet("qrcode.js")]
    public IActionResult QrCode() => Asset("qrcode.js", MediaTypeNames.Text.JavaScript);

    /// <summary>What is playing. With <paramref name="since"/>, holds the request until something changes.</summary>
    [HttpGet("state")]
    public async Task<IActionResult> GetState([FromQuery] long? since, CancellationToken cancellationToken)
    {
        if (!TryGetScope(out var user))
        {
            return Unauthorized();
        }

        if (since is { } seen)
        {
            await tracker.WaitForChange(seen, TimeSpan.FromSeconds(15), cancellationToken).ConfigureAwait(false);

            // The code may have been replaced or turned off during the wait.
            if (!TryGetScope(out user))
            {
                return Unauthorized();
            }
        }

        // Read the version first, so a change made while building the list is picked up by the next request.
        var version = tracker.Version;
        var owner = user is { } id ? users.GetUserById(id)?.Username : null;
        return Send(new State(version, owner, Active(user).Select(Describe).ToList()));
    }

    [HttpGet("cues/{sessionId}/{index:int}")]
    public async Task<IActionResult> GetCues(string sessionId, int index)
    {
        if (!TryGetScope(out var user))
        {
            return Unauthorized();
        }

        var session = Active(user).FirstOrDefault(s => s.Id == sessionId);
        var item = session is null ? null : library.GetItemById(session.NowPlayingItem.Id);
        var stream = session is null ? null : SubtitleStreams(session).FirstOrDefault(s => s.Index == index);
        if (item is null || stream is not { IsTextSubtitleStream: true })
        {
            return NotFound();
        }

        try
        {
            var cues = await loader.Load(item, MediaSourceId(session!), index).WaitAsync(TimeSpan.FromSeconds(20)).ConfigureAwait(false);
            return Send(cues);
        }
        catch (TimeoutException)
        {
            // Still extracting. Answer now, because a proxy in between may cut off long requests.
            return Accepted();
        }
#pragma warning disable CA1031 // Extraction can fail in many ways; the phone only needs to know that it did.
        catch (Exception ex)
#pragma warning restore CA1031
        {
            logger.LogError(ex, "Could not read subtitle track {Index} of {Item}", index, item.Name);
            return StatusCode(StatusCodes.Status502BadGateway);
        }
    }

    private static string MediaSourceId(SessionInfo s) =>
        string.IsNullOrEmpty(s.PlayState?.MediaSourceId) ? s.NowPlayingItem.Id.ToString("N") : s.PlayState.MediaSourceId;

    /// <summary>Checks the code. <paramref name="user"/> is whose playback it covers, or null for everyone's.</summary>
    private bool TryGetScope(out Guid? user)
    {
        user = null;
        var key = Request.Headers["X-PhoneSubs-Key"].ToString();
        if (key.Length == 0)
        {
            return false;
        }

        if (Plugin.Instance?.Configuration is { HouseholdCodeEnabled: true, JoinKey.Length: > 0 } config && UserCodes.Same(config.JoinKey, key))
        {
            return true;
        }

        user = codes.FindUser(key);
        return user is not null;
    }

    private IEnumerable<SessionInfo> Active(Guid? user)
    {
        var playing = sessions.Sessions.Where(s => s.NowPlayingItem is { MediaType: Jellyfin.Data.Enums.MediaType.Video });
        if (user is { } id)
        {
            return playing.Where(s => s.ContainsUser(id));
        }

        var localOnly = Plugin.Instance?.Configuration.LocalPlaybackOnly ?? true;
        return playing.Where(s => !localOnly || string.IsNullOrEmpty(s.RemoteEndPoint) || network.IsInLocalNetwork(s.RemoteEndPoint));
    }

    private IEnumerable<MediaStream> SubtitleStreams(SessionInfo session) =>
        Guid.TryParse(MediaSourceId(session), out var id)
            ? mediaSources.GetMediaStreams(id).Where(s => s.Type == MediaStreamType.Subtitle)
            : [];

    private Playback Describe(SessionInfo s)
    {
        var item = s.NowPlayingItem;
        var (ticks, paused) = tracker.GetPosition(s);
        ticks = Math.Clamp(ticks, 0, item.RunTimeTicks ?? long.MaxValue);

        var episode = item.SeriesName is not null;
        var number = item.ParentIndexNumber is { } season && item.IndexNumber is { } ep ? $"S{season}:E{ep} " : string.Empty;
        return new Playback(
            s.Id,
            s.DeviceName ?? s.Client ?? "Player",
            episode ? item.SeriesName! : item.Name,
            episode ? number + item.Name : item.ProductionYear?.ToString(System.Globalization.CultureInfo.InvariantCulture),
            MediaSourceId(s),
            ticks / TimeSpan.TicksPerMillisecond,
            item.RunTimeTicks / TimeSpan.TicksPerMillisecond,
            paused,
            (long)tracker.GetQuietTime(s).TotalMilliseconds,
            SubtitleStreams(s).Select(t => new Track(
                t.Index, t.DisplayTitle ?? t.Language ?? $"Track {t.Index}", t.Language, t.IsForced, t.IsTextSubtitleStream)).ToList());
    }

    private ContentResult Send<T>(T value)
    {
        Response.Headers.CacheControl = "no-store";
        return Content(JsonSerializer.Serialize(value, Json), MediaTypeNames.Application.Json);
    }

    private FileStreamResult Asset(string name, string type)
    {
        Response.Headers.CacheControl = "no-cache";
        Response.Headers["Referrer-Policy"] = "no-referrer";
        return File(typeof(Plugin).Assembly.GetManifestResourceStream("Web/" + name)!, type, enableRangeProcessing: true);
    }
}
