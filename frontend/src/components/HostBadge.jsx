/*
Purpose: Credit the officer who hosted an event, with their round profile photo.

Expected Request Information:
- host: { name, position, picture }, as PastEventsData builds it from that year's roster.
- onPhoto: true when drawn over a photo's dark scrim, so the text is white; otherwise it
  takes the page's theme colors.

Expected Response Information:
- "Hosted by <name>" with their title, as one line beside the photo. The photo is
  decoration; the name is the text.
*/

function HostBadge({ host, onPhoto = false }) {
    return (
        <p className={`hostBadge${onPhoto ? " hostBadge--onPhoto" : ""}`}>
            <img className="hostBadge__photo" src={host.picture} alt="" loading="lazy" />
            <span>
                Hosted by <strong>{host.name}</strong>
                <span className="hostBadge__role">{host.position}</span>
            </span>
        </p>
    );
}

export default HostBadge;
