import unittest
# Example: from src.functions.process_data import app

class TestUnit(unittest.TestCase):
    def test_example(self):
        # Your unit tests for a lambda handler would go here
        self.assertEqual(2 * 2, 4)

if __name__ == "__main__":
    unittest.main()
