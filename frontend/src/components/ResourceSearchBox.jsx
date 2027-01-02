/*
Purpose: The Resources page's search box, which also suggests tags to filter by.

Expected Request Information:
- id, label, placeholder: for the search field.
- value, onChange(text): the search text.
- suggestions: { tags, resources } to list while typing.
- onPickTag(tag), onPickResource(resource): run when a suggestion is chosen.
- highlightPattern: marks the typed words in each suggestion.

Expected Response Information:
- A combobox whose suggestion list holds matching tags (picked to filter by them) and resource names (picked to
  search for them), usable with the keyboard.
*/

import { Fragment, useState } from "react";
import HighlightMatch from "./HighlightMatch";

const GROUP_LABELS = {
    tag: "Filter by tag",
    resource: "Resources",
};

function ResourceSearchBox({
    id, label, placeholder, value, onChange, suggestions, onPickTag, onPickResource, highlightPattern,
}) {
    const [open, setOpen] = useState(false);
    const [activeKey, setActiveKey] = useState(null);

    const options = [
        ...suggestions.tags.map((tag) => ({ kind: "tag", key: `tag-${tag}`, tag })),
        ...suggestions.resources.map((resource) => ({ kind: "resource", key: `resource-${resource.rName}`, resource })),
    ];
    const activeIndex = options.findIndex((option) => option.key === activeKey);
    const listboxId = `${id}-suggestions`;
    const expanded = open && options.length > 0;
    const optionId = (index) => `${id}-option-${index}`;

    const choose = (option) => {
        if (option.kind === "tag") {
            onPickTag(option.tag);
        } else {
            onPickResource(option.resource);
        }
        setOpen(false);
        setActiveKey(null);
    };

    const moveActive = (step) => {
        setOpen(true);
        const nextIndex = activeIndex < 0
            ? (step > 0 ? 0 : options.length - 1)
            : (activeIndex + step + options.length) % options.length;
        setActiveKey(options[nextIndex].key);
    };

    const handleKeyDown = (event) => {
        if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.length > 0) {
            event.preventDefault();
            moveActive(event.key === "ArrowDown" ? 1 : -1);
        } else if (event.key === "Enter" && expanded && activeIndex >= 0) {
            event.preventDefault();
            choose(options[activeIndex]);
        } else if (event.key === "Escape") {
            setOpen(false);
            setActiveKey(null);
        }
    };

    return (
        <div className="resourceSearchBox">
            <label className="resourceSearchBox__label" htmlFor={id}>{label}</label>
            <div className="resourceSearchBox__field">
                <input
                    id={id}
                    type="search"
                    role="combobox"
                    autoComplete="off"
                    aria-autocomplete="list"
                    aria-expanded={expanded}
                    aria-controls={listboxId}
                    aria-activedescendant={expanded && activeIndex >= 0 ? optionId(activeIndex) : undefined}
                    placeholder={placeholder}
                    value={value}
                    onChange={(event) => {
                        onChange(event.target.value);
                        setOpen(true);
                        setActiveKey(null);
                    }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setOpen(false)}
                    onKeyDown={handleKeyDown}
                />
            </div>
            {expanded && (
                <ul
                    className="resourceSearchBox__suggestions"
                    id={listboxId}
                    role="listbox"
                    aria-label={`${label} suggestions`}
                >
                    {options.map((option, index) => (
                        <Fragment key={option.key}>
                            {(index === 0 || options[index - 1].kind !== option.kind) && (
                                <li className="resourceSearchBox__groupLabel" role="presentation">
                                    {GROUP_LABELS[option.kind]}
                                </li>
                            )}
                            <li
                                id={optionId(index)}
                                className="resourceSearchBox__option"
                                role="option"
                                aria-selected={index === activeIndex}
                                // Keeps focus in the input so its blur does not close the list before the click lands.
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => choose(option)}
                            >
                                {option.kind === "tag" ? (
                                    <>
                                        <span className="resourceSearchBox__optionTag">
                                            <HighlightMatch text={option.tag} pattern={highlightPattern} />
                                        </span>
                                        <span className="resourceSearchBox__optionHint">Add filter</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="resourceIcon" aria-hidden="true">
                                            {option.resource.rImage
                                                ? <img src={option.resource.rImage} alt="" />
                                                : option.resource.rName.charAt(0)}
                                        </span>
                                        <span>
                                            <HighlightMatch text={option.resource.rName} pattern={highlightPattern} />
                                        </span>
                                    </>
                                )}
                            </li>
                        </Fragment>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default ResourceSearchBox;
