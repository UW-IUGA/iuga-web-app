import { useState } from "react";
import { tagGroups } from "../assets/data/resourceTaxonomy";

function ResourceFilterGroup({ group, selectedTags, tagCounts, onToggleTag }) {
    const hasSelection = group.tags.some((tag) => selectedTags.includes(tag));
    const [open, setOpen] = useState(group.initiallyOpen || hasSelection);
    const optionsId = `resource-filters-${group.id}`;

    // Remember a group opened by a URL or suggestion so it stays open when its last tag is cleared.
    if (hasSelection && !open) setOpen(true);

    return (
        <fieldset>
            <legend>
                <button
                    className="resources__groupToggle"
                    type="button"
                    aria-expanded={open}
                    aria-controls={optionsId}
                    onClick={() => {
                        if (!hasSelection) setOpen((wasOpen) => !wasOpen);
                    }}
                >
                    {group.label}
                </button>
            </legend>
            <div id={optionsId} hidden={!open}>
                {group.tags.map((tag) => (
                    <label key={tag} className="resources__filterOption">
                        <input
                            type="checkbox"
                            checked={selectedTags.includes(tag)}
                            onChange={() => onToggleTag(tag)}
                        />
                        <span className="resources__filterName">{tag}</span>
                        <span className="resources__filterCount">{tagCounts[tag]}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export default function ResourceFilterGroups({ selectedTags, tagCounts, onToggleTag }) {
    return tagGroups.map((group) => (
        <ResourceFilterGroup
            key={group.id}
            group={group}
            selectedTags={selectedTags}
            tagCounts={tagCounts}
            onToggleTag={onToggleTag}
        />
    ));
}
