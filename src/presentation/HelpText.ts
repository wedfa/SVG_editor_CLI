export const HELP_TEXT = `Commands

  Document
    init [w] [h]                 new canvas (default 800x600)
    read <file.svg>              load an SVG document
    save [file.svg]              save current document
    canvas [w] [h]               show or resize the canvas

  Editing
    create <type> <id> [params] [in <containerId>]
      rect    <x> <y> <w> <h> [fill]
      circle  <cx> <cy> <r> [fill]
      ellipse <cx> <cy> <rx> <ry> [fill]
      line    <x1> <y1> <x2> <y2> [stroke]
      text    <x> <y> "content"
      g
    delete <id>                  delete a shape and its descendants
    move <id> <dx> <dy>          move (Composite: recurses into groups)
    scale <id> <factor>          scale (Composite: recurses into groups)
    set <id> <attr> <value>      set a style or geometry attribute
    group <newGid> <id>...       collect existing shapes into a new group
    ungroup <gid>                dissolve a group
    addto <gid> <id>             move an existing shape into a group
    front <id> / back <id>       change z-order

  History
    undo / redo                  one editing command = one undo unit

  Display
    tree [id]                    show the document tree
    show <id>                    show one shape's attributes
    help                         show this help

  Shell
    exit / quit                  leave the editor

Lines beginning with # are comments. Text arguments use double quotes.
`;
