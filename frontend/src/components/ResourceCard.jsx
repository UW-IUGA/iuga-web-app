import { resourceTagTones } from "../assets/data/Enum";

// Use for a Resources entry or organizer; set --resource-icon-size on the parent for dense layouts.
export function ResourceIcon({ resource, noFill = false }) {
    return (
        <div
            className={`resourceCardIcon${resource.rImageInset ? " resourceCardIcon--inset" : ""}${noFill ? " resourceCardIcon--noFill" : ""}`}
        >
            {resource.rImage ? (
                <img src={resource.rImage} alt={`${resource.rName} icon`} />
            ) : (
                <span aria-label={`${resource.rName} icon unavailable`}>{resource.rName.charAt(0)}</span>
            )}
        </div>
    );
}

const ResourceCard = ({ resource, category }) => {
    return (
        <article className="resourceCard editorial-card">
            <ResourceIcon resource={resource} />
            <div className="resourceCardContent">
                <h3>{resource.rName}</h3>
                <p>{resource.rDescription}</p>
                {resource.rLink ? (
                    <a className="pill-button pill-button--fill resourceCardLink" data-tone={resourceTagTones[category]} href={resource.rLink} target="_blank" rel="noreferrer">
                        Learn more
                        <span className="sr-only"> about {resource.rName} (opens in a new tab)</span>
                    </a>
                ) : (
                    <span className="resourceCardPending">Details coming soon</span>
                )}
            </div>
        </article>
    );
};

export default ResourceCard;
