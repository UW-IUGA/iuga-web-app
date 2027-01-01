/*
Purpose: Show where a page sits, with links back to the pages above it.

Expected Request Information:
- parents: [{ label, to }], from the top page down.
- current: the name of the page being shown.

Expected Response Information:
- One line of links ending in the current page's name, which shortens when the line runs out of room.
*/

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { Link } from "react-router-dom";

function Breadcrumb({ parents, current }) {
    return (
        <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
                {parents.map(({ label, to }) => (
                    <li key={to}>
                        <Link to={to}>{label}</Link>
                        <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
                    </li>
                ))}
                <li className="breadcrumb__current" aria-current="page">
                    {current}
                </li>
            </ol>
        </nav>
    );
}

export default Breadcrumb;
