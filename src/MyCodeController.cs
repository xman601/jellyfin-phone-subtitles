using System.Net.Mime;
using System.Text.Json;
using MediaBrowser.Controller.Library;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.PhoneSubtitles;

public record MyCode(string Name, bool On, string? Key, string? Address);

/// <summary>Lets any signed-in Jellyfin user turn phone subtitles on or off for their own playback.</summary>
[ApiController]
[Authorize]
[Route("PhoneSubs/me")]
[ApiExplorerSettings(IgnoreApi = true)]
public class MyCodeController(UserCodes codes, IUserManager users, PlaybackTracker tracker) : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [HttpGet]
    public IActionResult Get() => ForUser(_ => { });

    /// <summary>Turns it on. Keeps the current code if it is already on.</summary>
    [HttpPost("on")]
    public IActionResult TurnOn() => ForUser(id =>
    {
        if (codes.Get(id) is null)
        {
            codes.Create(id);
        }
    });

    [HttpPost("replace")]
    public IActionResult Replace() => ForUser(id =>
    {
        if (codes.Get(id) is not null)
        {
            codes.Create(id);
            tracker.Wake();
        }
    });

    [HttpPost("off")]
    public IActionResult TurnOff() => ForUser(id =>
    {
        codes.Remove(id);
        tracker.Wake();
    });

    private IActionResult ForUser(Action<Guid> change)
    {
        // Server API keys are signed in but belong to nobody.
        if (!Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var id)
            || id == Guid.Empty
            || users.GetUserById(id) is not { } user)
        {
            return Forbid();
        }

        change(id);
        var key = codes.Get(id);
        var address = Plugin.Instance?.Configuration.PhoneAddress;
        Response.Headers.CacheControl = "no-store";
        return Content(
            JsonSerializer.Serialize(new MyCode(user.Username, key is not null, key, string.IsNullOrWhiteSpace(address) ? null : address.Trim()), Json),
            MediaTypeNames.Application.Json);
    }
}
