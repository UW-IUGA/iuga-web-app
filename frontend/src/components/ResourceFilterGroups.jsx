/*
Purpose: The Resources page's filter groups: one fieldset of tag checkboxes, each with its result count, per group,
         under a name that folds the group.

Expected Request Information:
- selectedTags: the tags that are on.
- tagCounts: how many results each tag would give (useResourceFilters).
- onToggleTag(tag): turns a tag on or off.

Expected Response Information:
- The groups in tagGroups order. Every group starts open. A group opens once one of its tags is on,
  whether by its box, a link or a search suggestion, and stays open after it is unticked, so the filter is always in
  view. Only a group with nothing on can fold.
*/

import { useState } from "react";
import { tagGroups } from "../assets/data/resourceTaxonomy";

function ResourceFilterGroup({ group, selectedTags, tagCounts, onToggleTag }) {
    const hasSelection = group.tags.some((tag) => selectedTags.includes(tag));
    const [open, setOpen] = useState(true);
    const optionsId = `resource-filters-${group.id}`;

    // Remember a group opened by a URL or suggestion so it stays open when its last tag is cleared.
    if (hasSelection && !open) setOpen(true);

    const toggleOpen = () => {
        if (!hasSelection) setOpen((wasOpen) => !wasOpen);
    };

    return (
        <fieldset>
            <legend>
                <button
                    className="resources__groupToggle"
                    type="button"
                    aria-expanded={open}
                    aria-controls={optionsId}
                    onClick={toggleOpen}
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

function ResourceFilterGroups({ selectedTags, tagCounts, onToggleTag }) {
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

export default ResourceFilterGroups;
