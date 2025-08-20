/**
 * Processes a batch of records from a CSV file.
 * Adds a new column 'action' with value 'created'.
 */
exports.handler = async (event) => {
    // The input 'event' from the Step Functions Map state is an object with an "Items" property.
    const items = event.Items;

    const processedItems = items.map(item => ({
        ...item,
        action: 'created',
    }));

    return {
        processed_items: processedItems,
    };
};