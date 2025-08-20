const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { format } = require("@fast-csv/format");
const { v4: uuidv4 } = require("uuid");

const s3Client = new S3Client({});
const tempBucket = process.env.TEMP_S3_BUCKET;

/**
 * Receives a batch of processed items and writes them to a temporary CSV file in S3.
 */
exports.handler = async (event) => {
    const processedItems = event.processed_items || [];

    if (processedItems.length === 0) {
        return { status: "No items to process" };
    }

    if (!tempBucket) {
        throw new Error("Missing environment variable: TEMP_S3_BUCKET");
    }

    const batchKey = `temp/${uuidv4()}.csv`;

    // Use fast-csv to format the data into a CSV string
    const csvStream = format({ headers: true });
    const chunks = [];
    for (const chunk of csvStream) {
        chunks.push(chunk);
    }
    processedItems.forEach(item => csvStream.write(item));
    csvStream.end();
    
    const csvString = await new Promise((resolve, reject) => {
        const data = [];
        csvStream.on('data', (chunk) => data.push(chunk));
        csvStream.on('end', () => resolve(Buffer.concat(data).toString('utf-8')));
        csvStream.on('error', (err) => reject(err));
    });

    const putCommand = new PutObjectCommand({
        Bucket: tempBucket,
        Key: batchKey,
        Body: csvString,
    });

    await s3Client.send(putCommand);

    return {
        bucket: tempBucket,
        key: batchKey,
    };
};